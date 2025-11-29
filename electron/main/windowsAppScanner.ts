import { exec } from 'child_process';
import { promisify } from 'util';
import { readdir } from 'fs/promises';
import { join } from 'path';
import { Database } from './database';

const execAsync = promisify(exec);

export interface InstalledApp {
  name: string;
  processName: string;
  path: string;
  iconPath?: string;
}

export class WindowsAppScanner {
  private database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  /**
   * 扫描所有已安装的 Windows 应用
   */
  async scanInstalledApps(): Promise<InstalledApp[]> {
    const apps: InstalledApp[] = [];
    
    try {
      // 方法1: 从注册表获取已安装程序
      const registryApps = await this.scanRegistryApps();
      apps.push(...registryApps);

      // 方法2: 扫描开始菜单快捷方式
      const startMenuApps = await this.scanStartMenuApps();
      apps.push(...startMenuApps);

      // 方法3: 扫描 Program Files 目录
      const programFilesApps = await this.scanProgramFiles();
      apps.push(...programFilesApps);

      // 去重（基于进程名和路径）
      const uniqueApps = this.deduplicateApps(apps);
      
      return uniqueApps;
    } catch (error) {
      console.error('Error scanning installed apps:', error);
      return apps;
    }
  }

  /**
   * 从注册表扫描已安装的程序
   */
  private async scanRegistryApps(): Promise<InstalledApp[]> {
    const apps: InstalledApp[] = [];
    
    try {
      // 查询注册表中的已安装程序（包括32位和64位）
      const registryPaths = [
        'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
        'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      ];

      for (const regPath of registryPaths) {
        try {
          // 使用更简单的 PowerShell 命令，避免权限问题
          const { stdout } = await execAsync(
            `powershell -Command "Get-ItemProperty '${regPath}' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -ne $null -and $_.DisplayName -ne '' } | Select-Object DisplayName, InstallLocation, DisplayIcon | ConvertTo-Json -Depth 2"`
          );

          if (stdout && stdout.trim()) {
            try {
              const registryData = JSON.parse(stdout);
              const entries = Array.isArray(registryData) ? registryData : [registryData];
              
              for (const entry of entries) {
                if (entry && entry.DisplayName) {
                  const installPath = (entry.InstallLocation || '').trim();
                  const iconPath = (entry.DisplayIcon || '').trim();
                  
                  // 从 DisplayIcon 中提取 exe 路径（如果有）
                  let exePath = '';
                  let processName = '';
                  
                  if (iconPath && iconPath.toLowerCase().endsWith('.exe')) {
                    exePath = iconPath.split(',')[0]; // 移除可能的图标索引
                    processName = exePath.split('\\').pop()?.replace('.exe', '') || '';
                  } else if (installPath) {
                    // 尝试从安装路径获取可执行文件
                    const exeFiles = await this.findExeFiles(installPath);
                    if (exeFiles.length > 0) {
                      exePath = exeFiles[0];
                      processName = exeFiles[0].split('\\').pop()?.replace('.exe', '') || '';
                    } else {
                      // 如果找不到，尝试使用安装路径下的同名 exe
                      const appName = entry.DisplayName.replace(/[^a-zA-Z0-9]/g, '');
                      const possibleExe = require('path').join(installPath, `${appName}.exe`);
                      const fs = require('fs');
                      if (fs.existsSync(possibleExe)) {
                        exePath = possibleExe;
                        processName = appName;
                      }
                    }
                  }

                  // 如果仍然没有 processName，从 DisplayName 生成
                  if (!processName && entry.DisplayName) {
                    processName = entry.DisplayName.replace(/[^a-zA-Z0-9]/g, '') + '.exe';
                  }

                  if (processName && (exePath || installPath)) {
                    apps.push({
                      name: entry.DisplayName,
                      processName: processName.endsWith('.exe') ? processName : `${processName}.exe`,
                      path: exePath || installPath,
                      iconPath: iconPath || undefined,
                    });
                  }
                }
              }
            } catch (parseError) {
              console.warn(`Failed to parse registry data from ${regPath}:`, parseError);
            }
          }
        } catch (error: any) {
          // 某些注册表路径可能没有权限访问，继续尝试其他路径
          console.warn(`Error scanning registry path ${regPath}:`, error.message || error);
          continue;
        }
      }
    } catch (error) {
      console.error('Error scanning registry apps:', error);
    }

    return apps;
  }

  /**
   * 扫描开始菜单快捷方式
   */
  private async scanStartMenuApps(): Promise<InstalledApp[]> {
    const apps: InstalledApp[] = [];
    const startMenuPaths = [
      join(process.env.ProgramData || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
      join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    ];

    for (const startMenuPath of startMenuPaths) {
      try {
        const shortcuts = await this.scanDirectoryForShortcuts(startMenuPath);
        apps.push(...shortcuts);
      } catch (error) {
        // 目录可能不存在，忽略错误
        continue;
      }
    }

    return apps;
  }

  /**
   * 扫描目录中的快捷方式
   */
  private async scanDirectoryForShortcuts(dirPath: string): Promise<InstalledApp[]> {
    const apps: InstalledApp[] = [];
    
    try {
      const entries = await readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);
        
        if (entry.isDirectory()) {
          // 递归扫描子目录
          const subApps = await this.scanDirectoryForShortcuts(fullPath);
          apps.push(...subApps);
        } else if (entry.name.endsWith('.lnk')) {
          // 处理快捷方式
          try {
            const shortcutInfo = await this.parseShortcut(fullPath);
            if (shortcutInfo) {
              apps.push(shortcutInfo);
            }
          } catch (error) {
            // 忽略无法解析的快捷方式
            continue;
          }
        }
      }
    } catch (error) {
      // 忽略无法访问的目录
    }

    return apps;
  }

  /**
   * 解析快捷方式文件
   */
  private async parseShortcut(lnkPath: string): Promise<InstalledApp | null> {
    try {
      // 使用 PowerShell 解析快捷方式
      const { stdout } = await execAsync(
        `powershell -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('${lnkPath.replace(/'/g, "''")}'); $s.TargetPath"`
      );

      const targetPath = stdout.trim();
      if (targetPath && targetPath.endsWith('.exe')) {
        const processName = targetPath.split('\\').pop()?.replace('.exe', '') || '';
        const name = lnkPath.split('\\').pop()?.replace('.lnk', '') || processName;
        
        return {
          name,
          processName,
          path: targetPath,
        };
      }
    } catch (error) {
      // 忽略解析错误
    }

    return null;
  }

  /**
   * 扫描 Program Files 目录
   */
  private async scanProgramFiles(): Promise<InstalledApp[]> {
    const apps: InstalledApp[] = [];
    const programFilesPaths = [
      process.env['ProgramFiles'] || 'C:\\Program Files',
      process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
    ];

    for (const programFilesPath of programFilesPaths) {
      try {
        const entries = await readdir(programFilesPath, { withFileTypes: true });
        
        for (const entry of entries) {
          if (entry.isDirectory()) {
            const appPath = join(programFilesPath, entry.name);
            const exeFiles = await this.findExeFiles(appPath);
            
            for (const exePath of exeFiles) {
              const processName = exePath.split('\\').pop()?.replace('.exe', '') || '';
              apps.push({
                name: entry.name,
                processName,
                path: exePath,
              });
            }
          }
        }
      } catch (error) {
        // 忽略无法访问的目录
        continue;
      }
    }

    return apps;
  }

  /**
   * 在目录中查找 .exe 文件
   */
  private async findExeFiles(dirPath: string, maxDepth: number = 2, currentDepth: number = 0): Promise<string[]> {
    const exeFiles: string[] = [];
    
    if (currentDepth >= maxDepth) {
      return exeFiles;
    }

    try {
      const entries = await readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);
        
        if (entry.isFile() && entry.name.endsWith('.exe')) {
          // 跳过一些系统文件
          if (!this.isSystemExe(entry.name)) {
            exeFiles.push(fullPath);
          }
        } else if (entry.isDirectory() && currentDepth < maxDepth) {
          // 跳过一些系统目录
          if (!this.isSystemDirectory(entry.name)) {
            const subExeFiles = await this.findExeFiles(fullPath, maxDepth, currentDepth + 1);
            exeFiles.push(...subExeFiles);
          }
        }
      }
    } catch (error) {
      // 忽略无法访问的目录
    }

    return exeFiles;
  }

  /**
   * 判断是否是系统 exe 文件
   */
  private isSystemExe(fileName: string): boolean {
    const systemExes = [
      'uninstall.exe',
      'setup.exe',
      'installer.exe',
      'update.exe',
      'helper.exe',
      'service.exe',
    ];
    
    const lowerName = fileName.toLowerCase();
    return systemExes.some(exe => lowerName.includes(exe));
  }

  /**
   * 判断是否是系统目录
   */
  private isSystemDirectory(dirName: string): boolean {
    const systemDirs = [
      'windows',
      'system32',
      'syswow64',
      '$recycle.bin',
      'system volume information',
      'programdata',
      'appdata',
      'temp',
      'tmp',
    ];
    
    const lowerName = dirName.toLowerCase();
    return systemDirs.includes(lowerName);
  }

  /**
   * 去重应用列表
   */
  private deduplicateApps(apps: InstalledApp[]): InstalledApp[] {
    const seen = new Set<string>();
    const unique: InstalledApp[] = [];

    for (const app of apps) {
      // 使用进程名和路径作为唯一标识
      const key = `${app.processName.toLowerCase()}_${app.path.toLowerCase()}`;
      
      if (!seen.has(key) && app.processName && app.path) {
        seen.add(key);
        unique.push(app);
      }
    }

    return unique;
  }

  /**
   * 扫描并保存应用到数据库
   */
  async scanAndSaveApps(): Promise<number> {
    try {
      console.log('开始扫描 Windows 应用...');
      const installedApps = await this.scanInstalledApps();
      console.log(`扫描到 ${installedApps.length} 个应用`);

      if (installedApps.length === 0) {
        console.warn('未扫描到任何应用，可能是权限问题或扫描方法需要改进');
        return 0;
      }

      let savedCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;

      for (const installedApp of installedApps) {
        // 确保 processName 和 path 有效
        if (!installedApp.processName || !installedApp.path) {
          skippedCount++;
          continue;
        }

        const appId = this.generateAppId(installedApp.processName, installedApp.path);
        
        // 检查是否已存在
        const existing = await this.database.getAppById(appId);
        if (!existing) {
          // 自动识别分类
          const category = this.autoDetectCategory(
            installedApp.processName,
            installedApp.path,
            installedApp.name
          );

          const success = await this.database.saveApp({
            id: appId,
            name: installedApp.name,
            processName: installedApp.processName,
            path: installedApp.path,
            category,
            iconPath: installedApp.iconPath,
            isSystemApp: this.isSystemApp(installedApp.processName, installedApp.path) ? 1 : 0,
            isWhitelist: 0,
            isBlacklist: 0,
          });

          if (success) {
            savedCount++;
          } else {
            skippedCount++;
          }
        } else {
          // 应用已存在，可以选择更新信息（可选）
          updatedCount++;
        }
      }

      console.log(`扫描完成: 新增 ${savedCount} 个，已存在 ${updatedCount} 个，跳过 ${skippedCount} 个`);
      return savedCount;
    } catch (error) {
      console.error('Error scanning and saving apps:', error);
      throw error; // 抛出错误以便调用者处理
    }
  }

  /**
   * 生成应用ID（与 appMonitor 保持一致）
   */
  private generateAppId(processName: string, path: string): string {
    const crypto = require('crypto');
    const hash = crypto.createHash('md5').update(`${processName}${path}`).digest('hex');
    return hash.substring(0, 16);
  }

  /**
   * 自动识别应用分类
   */
  private autoDetectCategory(processName: string, path: string, name: string): string {
    const lowerProcess = processName.toLowerCase();
    const lowerPath = path.toLowerCase();
    const lowerName = name.toLowerCase();

    // 游戏
    if (
      lowerPath.includes('games') ||
      lowerPath.includes('steam') ||
      lowerPath.includes('epic games') ||
      lowerPath.includes('gog') ||
      lowerName.includes('game') ||
      lowerProcess.includes('game')
    ) {
      return 'Games';
    }

    // 办公软件
    if (
      lowerPath.includes('microsoft office') ||
      lowerPath.includes('office') ||
      lowerName.includes('office') ||
      lowerName.includes('word') ||
      lowerName.includes('excel') ||
      lowerName.includes('powerpoint') ||
      lowerName.includes('outlook')
    ) {
      return 'Office';
    }

    // 浏览器
    if (
      lowerProcess.includes('chrome') ||
      lowerProcess.includes('firefox') ||
      lowerProcess.includes('edge') ||
      lowerProcess.includes('opera') ||
      lowerProcess.includes('brave') ||
      lowerName.includes('browser')
    ) {
      return 'Browser';
    }

    // 开发工具
    if (
      lowerPath.includes('visual studio') ||
      lowerPath.includes('jetbrains') ||
      lowerPath.includes('vscode') ||
      lowerPath.includes('code') ||
      lowerName.includes('developer') ||
      lowerName.includes('ide')
    ) {
      return 'Development';
    }

    // 媒体娱乐
    if (
      lowerPath.includes('media') ||
      lowerName.includes('player') ||
      lowerName.includes('media') ||
      lowerName.includes('video') ||
      lowerName.includes('music')
    ) {
      return 'Media';
    }

    // 系统应用
    if (this.isSystemApp(processName, path)) {
      return 'System';
    }

    return 'Other';
  }

  /**
   * 判断是否是系统应用
   */
  private isSystemApp(_processName: string, path: string): boolean {
    const systemPaths = [
      'windows\\system32',
      'windows\\syswow64',
      'program files\\windows',
      'program files (x86)\\windows',
    ];

    const lowerPath = path.toLowerCase();
    return systemPaths.some(sysPath => lowerPath.includes(sysPath));
  }
}

