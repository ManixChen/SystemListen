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
   * 只从注册表获取应用（这是Windows系统显示应用的标准方式）
   * 不扫描进程，确保应用列表只显示应用，不显示进程
   */
  async scanInstalledApps(): Promise<InstalledApp[]> {
    const apps: InstalledApp[] = [];
    
    try {
      // 只从注册表获取已安装程序（这是Windows系统显示应用的标准方式）
      // 这与"程序和功能"、"设置->应用"中显示的应用一致
      const registryApps = await this.scanRegistryApps();
      console.log(`从注册表扫描到 ${registryApps.length} 个应用`);

      // 严格过滤：只保留主应用，排除所有辅助组件和系统更新
      const filteredApps = registryApps.filter(app => {
        const name = app.name.toLowerCase();
        const processName = app.processName.toLowerCase();
        
        // 排除系统更新和补丁
        if (name.includes('kb') || 
            name.includes('security update') ||
            name.includes('hotfix') ||
            name.includes('cumulative update') ||
            name.includes('update for') ||
            name.includes('windows update') ||
            name.includes('patch')) {
          return false;
        }
        
        // 排除运行时库和框架（这些不是主应用）
        if (name.includes('microsoft visual c++') ||
            name.includes('.net framework') ||
            name.includes('visual c++') ||
            name.includes('runtime') ||
            name.includes('redistributable')) {
          return false;
        }
        
        // 排除辅助组件（更严格的判断）
        const auxiliaryKeywords = [
          'update', 'updater', 'installer', 'uninstaller', 'helper',
          'service', 'runtime', 'support', 'component', 'extension',
          'plugin', 'addon', 'tool', 'utility', 'daemon', 'background',
          'monitor', 'tray', 'notifier', 'launcher', 'config', 'setup',
          'hotfix', 'patch', 'language pack', 'localization', 'redistributable',
          'sdk', 'framework', 'library', 'lib', 'driver', 'hotfix'
        ];
        
        // 如果名称或进程名包含辅助关键词，直接排除
        const hasAuxiliaryKeyword = auxiliaryKeywords.some(keyword => 
          name.includes(keyword) || processName.includes(keyword)
        );
        
        if (hasAuxiliaryKeyword) {
          return false;
        }
        
        // 排除只有进程名没有应用名称的（可能是进程而不是应用）
        if (!app.name || app.name.trim().length === 0 || app.name === processName) {
          return false;
        }
        
        // 排除名称太短或只有数字的（可能是系统组件）
        if (app.name.trim().length < 3 || /^\d+$/.test(app.name.trim())) {
          return false;
        }
        
        // 只保留有明确应用名称的（排除只有进程名的）
        // 主应用通常有完整的应用名称，而不是只有进程名
        if (app.name.toLowerCase() === app.processName.toLowerCase().replace('.exe', '')) {
          // 如果应用名称和进程名相同（去除.exe），可能是进程而不是应用
          return false;
        }
        
        return true;
      });
      
      console.log(`过滤后剩余 ${filteredApps.length} 个应用`);

      // 去重（基于应用名称，合并同一应用的不同组件）
      const uniqueApps = this.deduplicateApps(filteredApps);
      console.log(`去重后剩余 ${uniqueApps.length} 个应用`);
      
      return uniqueApps;
    } catch (error) {
      console.error('Error scanning installed apps:', error);
      return apps;
    }
  }

  /**
   * 判断是否是主应用程序（而不是辅助组件）
   * 已废弃：使用更严格的过滤逻辑
   */
  // @ts-ignore - 保留方法以备将来使用
  private isMainApplication(name: string): boolean {
    // 如果名称中包含辅助关键词，但同时也包含主程序标识，则可能是主程序
    // 例如 "Docker Desktop" 包含 "Desktop"，这是主程序标识
    const mainAppKeywords = ['desktop', 'application', 'app', 'studio', 'editor'];
    return mainAppKeywords.some(keyword => name.includes(keyword));
  }

  /**
   * 从注册表扫描已安装的程序
   * 只获取应用，不扫描进程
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
          // 获取更完整的信息，包括 Publisher（用于识别辅助组件）
          // 设置 UTF-8 编码以正确处理中文名称
          const { stdout } = await execAsync(
            `powershell -Command "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-ItemProperty '${regPath}' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -ne $null -and $_.DisplayName -ne '' } | Select-Object DisplayName, InstallLocation, DisplayIcon, Publisher, UninstallString | ConvertTo-Json -Depth 2 -Compress"`
          );

          if (stdout && stdout.trim()) {
            try {
              const registryData = JSON.parse(stdout);
              const entries = Array.isArray(registryData) ? registryData : [registryData];
              
              for (const entry of entries) {
                if (entry && entry.DisplayName) {
                  const displayName = entry.DisplayName.trim();
                  const installPath = (entry.InstallLocation || '').trim();
                  const iconPath = (entry.DisplayIcon || '').trim();
                  
                  // 从 DisplayIcon 中提取主程序路径（如果有）
                  let exePath = '';
                  let processName = '';
                  
                  if (iconPath && iconPath.toLowerCase().endsWith('.exe')) {
                    exePath = iconPath.split(',')[0]; // 移除可能的图标索引
                    processName = exePath.split('\\').pop()?.replace('.exe', '') || '';
                  } else if (installPath) {
                    // 尝试从安装路径获取主程序（只查找主程序，不扫描所有exe）
                    const mainExe = await this.findMainExecutable(installPath, displayName);
                    if (mainExe) {
                      exePath = mainExe;
                      processName = mainExe.split('\\').pop()?.replace('.exe', '') || '';
                    }
                  }

                  // 如果仍然没有 processName，从 DisplayName 生成（但不扫描文件系统）
                  if (!processName && displayName) {
                    // 提取应用名称的核心部分作为进程名
                    const coreName = this.extractCoreAppName(displayName);
                    processName = coreName + '.exe';
                  }

                  // 只添加有效的应用（有名称和路径）
                  if (displayName && (exePath || installPath)) {
                    apps.push({
                      name: displayName,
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
   * 查找主可执行文件（不扫描所有exe，只查找主程序）
   */
  private async findMainExecutable(installPath: string, appName: string): Promise<string | null> {
    try {
      const fs = require('fs');
      const path = require('path');
      
      // 尝试常见的可执行文件名
      const commonNames = [
        appName.replace(/[^a-zA-Z0-9]/g, ''),
        appName.split(' ')[0],
        path.basename(installPath),
      ];
      
      // 移除空字符串
      const validNames = commonNames.filter(name => name && name.length > 0);
      
      for (const name of validNames) {
        const possiblePaths = [
          path.join(installPath, `${name}.exe`),
          path.join(installPath, `${name.toLowerCase()}.exe`),
          path.join(installPath, 'bin', `${name}.exe`),
          path.join(installPath, 'bin', `${name.toLowerCase()}.exe`),
        ];
        
        for (const exePath of possiblePaths) {
          if (fs.existsSync(exePath)) {
            return exePath;
          }
        }
      }
      
      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * 验证并查找主应用的可执行文件路径
   * 这个方法会：
   * 1. 清理路径（移除引号、空格等）
   * 2. 检查路径是否是有效的可执行文件
   * 3. 如果是快捷方式，解析真实路径
   * 4. 如果是目录，查找其中的主应用可执行文件
   * 5. 验证找到的文件是否是主应用（不是辅助组件）
   */
  private async validateAndFindMainExecutable(
    path: string,
    appName: string,
    processName: string
  ): Promise<string | null> {
    try {
      const fs = require('fs');
      const pathModule = require('path');

      // 清理路径：移除引号、前后空格
      let cleanPath = (path || '').trim().replace(/^["']|["']$/g, '');
      
      if (!cleanPath) {
        return null;
      }

      // 转换为绝对路径（如果是相对路径）
      if (!pathModule.isAbsolute(cleanPath)) {
        // 尝试从常见位置解析
        const possibleBases = [
          process.env.ProgramFiles || 'C:\\Program Files',
          process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
          process.env.ProgramData || 'C:\\ProgramData',
        ];
        
        for (const base of possibleBases) {
          const fullPath = pathModule.join(base, cleanPath);
          if (fs.existsSync(fullPath)) {
            cleanPath = fullPath;
            break;
          }
        }
      }

      // 处理环境变量（如 %ProgramFiles%）
      cleanPath = cleanPath.replace(/%([^%]+)%/g, (match, varName) => {
        return process.env[varName] || match;
      });

      // 如果路径不存在，尝试从应用名称和进程名推断
      if (!fs.existsSync(cleanPath)) {
        // 尝试从常见位置查找
        const inferredPath = await this.inferExecutablePath(appName, processName);
        if (inferredPath && fs.existsSync(inferredPath)) {
          cleanPath = inferredPath;
        } else {
          // 如果还是找不到，尝试从开始菜单查找
          const startMenuPath = await this.findFromStartMenu(appName, processName);
          if (startMenuPath && fs.existsSync(startMenuPath)) {
            cleanPath = startMenuPath;
          } else {
            // 最后尝试：如果路径是目录名，尝试在常见位置查找
            const dirName = pathModule.basename(cleanPath);
            const possibleBases = [
              process.env.ProgramFiles || 'C:\\Program Files',
              process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
              process.env.ProgramData || 'C:\\ProgramData',
              process.env.LOCALAPPDATA || process.env.APPDATA || '',
            ].filter(Boolean);
            
            for (const base of possibleBases) {
              const testPath = pathModule.join(base, dirName);
              if (fs.existsSync(testPath)) {
                cleanPath = testPath;
                break;
              }
            }
          }
        }
      }

      // 如果路径仍然不存在，返回 null
      if (!fs.existsSync(cleanPath)) {
        console.warn(`Path not found for app: ${appName}, path: ${path}, processName: ${processName}`);
        return null;
      }

      let stats = fs.statSync(cleanPath);

      // 如果是快捷方式（.lnk），解析真实路径
      if (stats.isFile() && cleanPath.toLowerCase().endsWith('.lnk')) {
        try {
          const shortcutPath = await this.parseShortcutPath(cleanPath);
          if (shortcutPath && fs.existsSync(shortcutPath)) {
            cleanPath = shortcutPath;
            stats = fs.statSync(cleanPath);
          } else {
            return null;
          }
        } catch (error) {
          return null;
        }
      }

      // 如果已经是可执行文件，验证是否是主应用
      if (stats.isFile() && cleanPath.toLowerCase().endsWith('.exe')) {
        const fileName = pathModule.basename(cleanPath).toLowerCase();
        // 验证文件名是否是主应用（不是辅助组件）
        if (this.isMainApplicationEntry(appName, fileName.replace('.exe', ''))) {
          return cleanPath;
        }
        // 即使验证失败，如果路径存在且是exe文件，也返回（可能是特殊情况）
        // 但优先返回通过验证的
        return cleanPath;
      }

      // 如果是文件但不是 .exe，尝试在同目录查找同名 .exe
      if (stats.isFile() && !cleanPath.toLowerCase().endsWith('.exe')) {
        const dir = pathModule.dirname(cleanPath);
        const baseName = pathModule.basename(cleanPath, pathModule.extname(cleanPath));
        const exePath = pathModule.join(dir, `${baseName}.exe`);
        if (fs.existsSync(exePath) && fs.statSync(exePath).isFile()) {
          const fileName = pathModule.basename(exePath).toLowerCase();
          if (this.isMainApplicationEntry(appName, fileName.replace('.exe', ''))) {
            return exePath;
          }
        }
      }

      // 如果是目录，查找主应用可执行文件
      if (stats.isDirectory()) {
        // 首先尝试使用应用名称查找
        const mainExe = await this.findMainExecutable(cleanPath, appName);
        if (mainExe && fs.existsSync(mainExe)) {
          const fileName = pathModule.basename(mainExe).toLowerCase();
          // 验证是否是主应用
          if (this.isMainApplicationEntry(appName, fileName.replace('.exe', ''))) {
            return mainExe;
          }
        }

        // 如果找不到，尝试使用进程名查找
        if (processName) {
          const exeName = processName.replace(/\.exe$/i, '');
          const possiblePaths = [
            pathModule.join(cleanPath, `${exeName}.exe`),
            pathModule.join(cleanPath, `${exeName}.EXE`),
            pathModule.join(cleanPath, 'bin', `${exeName}.exe`),
            pathModule.join(cleanPath, 'bin', `${exeName}.EXE`),
            pathModule.join(cleanPath, 'app', `${exeName}.exe`),
            pathModule.join(cleanPath, 'app', `${exeName}.EXE`),
            pathModule.join(cleanPath, 'application', `${exeName}.exe`),
            pathModule.join(cleanPath, 'application', `${exeName}.EXE`),
          ];

          for (const exePath of possiblePaths) {
            if (fs.existsSync(exePath)) {
              const fileStats = fs.statSync(exePath);
              if (fileStats.isFile()) {
                const fileName = pathModule.basename(exePath).toLowerCase();
                // 验证是否是主应用
                if (this.isMainApplicationEntry(appName, fileName.replace('.exe', ''))) {
                  return exePath;
                }
              }
            }
          }
        }

        // 最后尝试扫描目录查找主应用（增加深度到3层）
        const foundExe = await this.scanDirectoryForMainExecutable(cleanPath, appName, 3);
        if (foundExe) {
          return foundExe;
        }

        // 如果还是找不到，尝试更宽松的策略：查找目录中任何 .exe 文件（不验证是否是主应用）
        // 但优先选择文件名最短的（通常是主程序）
        const anyExe = await this.findAnyExecutableInDirectory(cleanPath);
        if (anyExe) {
          return anyExe;
        }
      }

      return null;
    } catch (error) {
      console.error('Error validating executable path:', error);
      return null;
    }
  }

  /**
   * 解析快捷方式文件获取真实路径
   */
  private async parseShortcutPath(lnkPath: string): Promise<string | null> {
    try {
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      // 使用 PowerShell 解析快捷方式
      const { stdout } = await execAsync(
        `powershell -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('${lnkPath.replace(/'/g, "''")}'); $s.TargetPath"`
      );

      const targetPath = stdout.trim();
      if (targetPath && targetPath.toLowerCase().endsWith('.exe')) {
        return targetPath;
      }
    } catch (error) {
      // 忽略解析错误
    }
    return null;
  }

  /**
   * 从应用名称和进程名推断可执行文件路径
   */
  private async inferExecutablePath(appName: string, processName: string): Promise<string | null> {
    try {
      const fs = require('fs');
      const pathModule = require('path');
      
      // 提取可能的目录名和文件名
      const appDirNames = [
        appName,
        appName.replace(/[^a-zA-Z0-9]/g, ''),
        appName.split(' ')[0],
      ].filter(Boolean);

      const exeNames = [];
      if (processName) {
        exeNames.push(processName.replace(/\.exe$/i, ''));
      }
      exeNames.push(...appDirNames);

      // 在常见位置查找
      const searchBases = [
        process.env.ProgramFiles || 'C:\\Program Files',
        process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
        process.env.ProgramData || 'C:\\ProgramData',
        process.env.LOCALAPPDATA || '',
        process.env.APPDATA || '',
      ].filter(Boolean);

      for (const base of searchBases) {
        for (const dirName of appDirNames) {
          const appDir = pathModule.join(base, dirName);
          if (fs.existsSync(appDir) && fs.statSync(appDir).isDirectory()) {
            // 在目录中查找可执行文件
            for (const exeName of exeNames) {
              const possiblePaths = [
                pathModule.join(appDir, `${exeName}.exe`),
                pathModule.join(appDir, `${exeName}.EXE`),
                pathModule.join(appDir, 'bin', `${exeName}.exe`),
                pathModule.join(appDir, 'app', `${exeName}.exe`),
              ];

              for (const exePath of possiblePaths) {
                if (fs.existsSync(exePath) && fs.statSync(exePath).isFile()) {
                  return exePath;
                }
              }
            }
          }
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * 从开始菜单查找应用
   */
  private async findFromStartMenu(appName: string, _processName: string): Promise<string | null> {
    try {
      const fs = require('fs');
      const pathModule = require('path');

      const startMenuPaths = [
        pathModule.join(process.env.ProgramData || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
        pathModule.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
      ];

      for (const startMenuPath of startMenuPaths) {
        if (!fs.existsSync(startMenuPath)) {
          continue;
        }

        try {
          // 递归查找开始菜单中的快捷方式
          const found = await this.scanStartMenuRecursive(startMenuPath, appName);
          if (found) {
            return found;
          }
        } catch (error) {
          // 忽略错误，继续查找
          continue;
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * 递归扫描开始菜单查找应用快捷方式
   */
  private async scanStartMenuRecursive(dirPath: string, appName: string, maxDepth: number = 3, currentDepth: number = 0): Promise<string | null> {
    if (currentDepth >= maxDepth) {
      return null;
    }

    try {
      const fs = require('fs');
      const pathModule = require('path');
      const { readdir } = require('fs/promises');

      const entries = await readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = pathModule.join(dirPath, entry.name);
        
        if (entry.isFile() && entry.name.toLowerCase().endsWith('.lnk')) {
          // 检查快捷方式名称是否匹配应用名称
          const lnkName = entry.name.toLowerCase();
          const appNameLower = appName.toLowerCase();
          
          if (lnkName.includes(appNameLower) || appNameLower.includes(lnkName.replace('.lnk', ''))) {
            const targetPath = await this.parseShortcutPath(fullPath);
            if (targetPath && fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
              return targetPath;
            }
          }
        } else if (entry.isDirectory() && currentDepth < maxDepth) {
          // 递归查找子目录
          const found = await this.scanStartMenuRecursive(fullPath, appName, maxDepth, currentDepth + 1);
          if (found) {
            return found;
          }
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * 在目录中查找任何可执行文件（作为最后手段）
   * 优先选择文件名最短的（通常是主程序）
   */
  private async findAnyExecutableInDirectory(dirPath: string, maxDepth: number = 2, currentDepth: number = 0): Promise<string | null> {
    if (currentDepth >= maxDepth) {
      return null;
    }

    try {
      const fs = require('fs');
      const pathModule = require('path');
      const { readdir } = require('fs/promises');

      const entries = await readdir(dirPath, { withFileTypes: true });
      const exeFiles: Array<{ path: string; length: number }> = [];

      // 先查找当前目录的文件
      for (const entry of entries) {
        if (entry.isFile() && entry.name.toLowerCase().endsWith('.exe')) {
          const exePath = pathModule.join(dirPath, entry.name);
          const fileName = entry.name.toLowerCase();
          
          // 跳过明显的辅助程序
          const skipKeywords = ['uninstall', 'installer', 'updater', 'helper', 'service', 'crash', 'error'];
          if (!skipKeywords.some(keyword => fileName.includes(keyword))) {
            // 验证文件确实存在且是文件
            try {
              const stats = fs.statSync(exePath);
              if (stats.isFile()) {
                exeFiles.push({ path: exePath, length: entry.name.length });
              }
            } catch (error) {
              // 忽略错误
            }
          }
        }
      }

      // 如果找到，选择最短的
      if (exeFiles.length > 0) {
        exeFiles.sort((a, b) => a.length - b.length);
        return exeFiles[0].path;
      }

      // 如果没找到，查找子目录（只查找常见的主程序目录）
      if (currentDepth < maxDepth) {
        const priorityDirs = ['bin', 'app', 'application', 'exe'];
        
        for (const entry of entries) {
          if (entry.isDirectory()) {
            const dirName = entry.name.toLowerCase();
            if (priorityDirs.some(priority => dirName.includes(priority))) {
              const subPath = pathModule.join(dirPath, entry.name);
              const found = await this.findAnyExecutableInDirectory(subPath, maxDepth, currentDepth + 1);
              if (found) {
                return found;
              }
            }
          }
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * 扫描目录查找主应用可执行文件（限制深度和数量，避免性能问题）
   */
  private async scanDirectoryForMainExecutable(
    dirPath: string,
    appName: string,
    maxDepth: number = 3,
    currentDepth: number = 0
  ): Promise<string | null> {
    if (currentDepth >= maxDepth) {
      return null;
    }

    try {
      const fs = require('fs');
      const pathModule = require('path');
      const { readdir } = require('fs/promises');

      const entries = await readdir(dirPath, { withFileTypes: true });

      // 先查找文件（优先）
      // 按文件名长度排序，优先选择较短的（通常是主程序）
      const exeFiles: Array<{ path: string; name: string; length: number }> = [];
      
      for (const entry of entries) {
        if (entry.isFile() && entry.name.toLowerCase().endsWith('.exe')) {
          const exePath = pathModule.join(dirPath, entry.name);
          const fileName = entry.name.toLowerCase().replace('.exe', '');
          
          // 验证是否是主应用
          if (this.isMainApplicationEntry(appName, fileName)) {
            exeFiles.push({ path: exePath, name: fileName, length: entry.name.length });
          }
        }
      }

      // 如果找到多个，优先选择文件名最短的（通常是主程序）
      if (exeFiles.length > 0) {
        exeFiles.sort((a, b) => a.length - b.length);
        return exeFiles[0].path;
      }

      // 如果没找到，再查找子目录（限制深度）
      if (currentDepth < maxDepth) {
        // 优先查找常见的主程序目录
        const priorityDirs = ['bin', 'app', 'application', 'exe', 'executable'];
        const otherDirs: string[] = [];

        for (const entry of entries) {
          if (entry.isDirectory()) {
            const dirName = entry.name.toLowerCase();
            // 跳过一些明显不是主程序的目录
            const skipDirs = ['update', 'updater', 'installer', 'helper', 'service', 'support', 'runtime', 'redist', 'vcredist', 'dotnet', 'framework', 'common files', 'temp', 'tmp', 'log', 'logs'];
            if (skipDirs.some(skip => dirName.includes(skip))) {
              continue;
            }

            if (priorityDirs.some(priority => dirName.includes(priority))) {
              priorityDirs.push(entry.name);
            } else {
              otherDirs.push(entry.name);
            }
          }
        }

        // 先查找优先目录
        for (const dirName of priorityDirs) {
          const subPath = pathModule.join(dirPath, dirName);
          if (fs.existsSync(subPath)) {
            const found = await this.scanDirectoryForMainExecutable(subPath, appName, maxDepth, currentDepth + 1);
            if (found) {
              return found;
            }
          }
        }

        // 再查找其他目录
        for (const dirName of otherDirs) {
          const subPath = pathModule.join(dirPath, dirName);
          const found = await this.scanDirectoryForMainExecutable(subPath, appName, maxDepth, currentDepth + 1);
          if (found) {
            return found;
          }
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * 扫描开始菜单快捷方式（已废弃，不再使用）
   * 只从注册表获取应用，不扫描进程
   */
  // @ts-ignore - 保留方法以备将来使用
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
   * 扫描 Program Files 目录（已废弃，不再使用）
   * 只从注册表获取应用，不扫描进程
   */
  // @ts-ignore - 保留方法以备将来使用
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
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
   * 去重应用列表 - 基于应用名称（DisplayName）
   * 同一应用的不同组件会被合并为一个应用
   * 严格去重，确保每个应用只显示一个主程序
   */
  private deduplicateApps(apps: InstalledApp[]): InstalledApp[] {
    const appMap = new Map<string, InstalledApp>();

    for (const app of apps) {
      if (!app.name || !app.path) {
        continue;
      }

      // 提取应用的核心名称（去除版本号、特殊字符等）
      // 例如："Adobe Photoshop CC 2018" -> "adobephotoshopcc"
      // "Docker Desktop" -> "dockerdesktop"
      const coreName = this.extractCoreAppName(app.name);
      
      // 如果核心名称为空，跳过
      if (!coreName || coreName.length === 0) {
        continue;
      }
      
      // 使用核心名称作为唯一标识
      // 这样可以合并同一应用的不同组件（如 Docker Desktop 的所有组件）
      const key = coreName;
      
      if (!appMap.has(key)) {
        // 新应用，直接添加
        appMap.set(key, app);
      } else {
        // 已存在，选择更合适的应用（主程序）
        const existing = appMap.get(key)!;
        
        // 判断哪个是主程序
        const currentIsMain = this.isMainApplicationEntry(app.name, app.processName);
        const existingIsMain = this.isMainApplicationEntry(existing.name, existing.processName);
        
        if (currentIsMain && !existingIsMain) {
          // 当前是主程序，替换现有的辅助组件
          appMap.set(key, app);
        } else if (!currentIsMain && existingIsMain) {
          // 现有是主程序，保留现有的
          continue;
        } else {
          // 都是主程序或都是辅助组件，选择名称更短的（通常是主程序）
          // 或者选择路径更合理的（在安装目录根目录下的）
          const currentPathScore = this.getPathScore(app.path);
          const existingPathScore = this.getPathScore(existing.path);
          
          if (currentPathScore > existingPathScore) {
            appMap.set(key, app);
          } else if (currentPathScore === existingPathScore && app.name.length < existing.name.length) {
            appMap.set(key, app);
          }
        }
      }
    }

    return Array.from(appMap.values());
  }

  /**
   * 判断是否是主应用程序条目（而不是辅助组件）
   */
  private isMainApplicationEntry(name: string, processName: string): boolean {
    const lowerName = name.toLowerCase();
    const lowerProcess = processName.toLowerCase();
    
    // 辅助组件关键词
    const auxiliaryKeywords = [
      'update', 'updater', 'installer', 'uninstaller', 'helper',
      'service', 'runtime', 'support', 'component', 'extension',
      'plugin', 'addon', 'tool', 'utility', 'daemon', 'background',
      'monitor', 'tray', 'notifier', 'launcher', 'config', 'setup'
    ];
    
    // 如果名称或进程名包含辅助关键词，则不是主程序
    const hasAuxiliaryKeyword = auxiliaryKeywords.some(keyword => 
      lowerName.includes(keyword) || lowerProcess.includes(keyword)
    );
    
    // 主程序标识
    const mainAppKeywords = ['desktop', 'application', 'app', 'studio', 'editor', 'player'];
    const hasMainAppKeyword = mainAppKeywords.some(keyword => 
      lowerName.includes(keyword) || lowerProcess.includes(keyword)
    );
    
    // 如果包含主程序关键词，优先认为是主程序
    if (hasMainAppKeyword) {
      return true;
    }
    
    // 如果不包含辅助关键词，认为是主程序
    return !hasAuxiliaryKeyword;
  }

  /**
   * 获取路径评分（用于选择主程序）
   * 根目录下的程序评分更高
   */
  private getPathScore(path: string): number {
    const pathParts = path.split('\\').filter(p => p.length > 0);
    // 路径层级越少，评分越高（通常在根目录下的程序是主程序）
    return 100 - pathParts.length;
  }

  /**
   * 提取应用的核心名称（去除版本号、特殊字符等）
   * 例如："Adobe Photoshop CC 2018" -> "adobephotoshopcc"
   * "Docker Desktop" -> "dockerdesktop"
   * "2345好压 v1.0" -> "2345好压"
   */
  private extractCoreAppName(name: string): string {
    let coreName = name.toLowerCase().trim();
    
    // 移除版本号（如 CC 2018, v1.0, version 2.0, 1.2.3 等）
    // 注意：CC 2018 这种格式也要移除
    coreName = coreName.replace(/\s*(cc\s*)?\d{4}.*$/i, ''); // 移除 "CC 2018", "2018" 等
    coreName = coreName.replace(/\s*v?\d+\.\d+.*$/, ''); // 移除 "v1.0", "1.2.3" 等
    coreName = coreName.replace(/\s*version\s*\d+.*$/i, ''); // 移除 "version 2.0"
    
    // 移除常见的后缀词（但要保留在主名称中的词，如 "Docker Desktop"）
    const suffixes = [
      'installer', 'setup', 'uninstaller', 'updater', 'update',
      'helper', 'service', 'launcher', 'tool', 'utility', 'runtime',
      'support', 'component', 'extension', 'plugin'
    ];
    for (const suffix of suffixes) {
      // 只在末尾移除这些词
      const regex = new RegExp(`\\s+${suffix}\\s*$`, 'i');
      coreName = coreName.replace(regex, '');
    }
    
    // 移除特殊字符，只保留字母、数字和中文
    coreName = coreName.replace(/[^\w\u4e00-\u9fa5]/g, '');
    
    return coreName.trim();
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

        // 验证并获取主应用的可执行文件路径
        const mainExePath = await this.validateAndFindMainExecutable(
          installedApp.path,
          installedApp.name,
          installedApp.processName
        );

        // 如果找不到有效的主应用可执行文件，跳过
        if (!mainExePath) {
          skippedCount++;
          continue;
        }

        // 验证找到的可执行文件是否是主应用（不是辅助组件）
        const exeFileName = mainExePath.split('\\').pop()?.toLowerCase() || '';
        if (!this.isMainApplicationEntry(installedApp.name, exeFileName.replace('.exe', ''))) {
          skippedCount++;
          continue;
        }

        // 更新路径为找到的主应用可执行文件路径
        installedApp.path = mainExePath;
        installedApp.processName = exeFileName;

        // 规范化进程名（不区分大小写）
        const normalizedProcessName = installedApp.processName.toLowerCase();
        const appId = this.generateAppId(normalizedProcessName, installedApp.path);
        
        // 检查是否已存在（基于ID - 现在大小写不敏感）
        let existing = await this.database.getAppById(appId);
        
        // 如果不存在，尝试基于进程名（不区分大小写）查找
        if (!existing) {
          // 查找具有相同进程名（不区分大小写）的应用
          const allApps = await this.database.getApps();
          existing = allApps.find(app => {
            const existingProcessName = app.processName.toLowerCase();
            return existingProcessName === normalizedProcessName;
          }) || null;
        }
        
        // 如果仍然不存在，尝试基于应用名称查找（合并同一应用的不同组件）
        if (!existing) {
          const coreName = this.extractCoreAppName(installedApp.name);
          
          // 如果核心名称为空，跳过（这可能是进程而不是应用）
          if (!coreName || coreName.length === 0) {
            skippedCount++;
            continue;
          }
          
          // 查找具有相同核心名称的应用
          const allApps = await this.database.getApps();
          existing = allApps.find(app => {
            const existingCoreName = this.extractCoreAppName(app.name);
            return existingCoreName === coreName && existingCoreName.length > 0;
          }) || null;
        }
        
        if (!existing) {
          // 新应用，自动识别分类和子分类
          const categoryInfo = this.autoDetectCategoryWithSub(
            installedApp.processName,
            installedApp.path,
            installedApp.name
          );

          const success = await this.database.saveApp({
            id: appId,
            name: installedApp.name,
            processName: normalizedProcessName, // 保存为小写，保持一致性
            path: installedApp.path,
            category: categoryInfo.category,
            subCategory: categoryInfo.subCategory,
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
          // 应用已存在，更新信息（如果路径或图标有变化）
          if (existing.path !== installedApp.path || 
              (installedApp.iconPath && existing.iconPath !== installedApp.iconPath)) {
            const categoryInfo = this.autoDetectCategoryWithSub(
              installedApp.processName,
              installedApp.path,
              installedApp.name
            );
            
            // 如果找到的是基于进程名匹配的，需要合并进程名到 app_processes 表
            if (existing.id !== appId) {
              // 这是大小写不同的重复应用，需要合并
              // 将新进程名添加到 app_processes 表
              await this.database.addAppProcess(existing.id, normalizedProcessName, false);
              
              // 更新应用信息（保留更好的名称和路径）
              const betterName = installedApp.name.length > existing.name.length ? installedApp.name : existing.name;
              const betterPath = installedApp.path || existing.path;
              
              await this.database.saveApp({
                id: existing.id, // 使用现有ID
                name: betterName, // 保留更好的名称
                processName: existing.processName, // 保留原进程名（作为主进程名）
                path: betterPath, // 更新路径
                category: categoryInfo.category,
                subCategory: categoryInfo.subCategory,
                iconPath: installedApp.iconPath || existing.iconPath,
                isSystemApp: this.isSystemApp(installedApp.processName, installedApp.path) ? 1 : 0,
                isWhitelist: existing.isWhitelist,
                isBlacklist: existing.isBlacklist,
              });
            } else {
              // 相同ID，正常更新
              await this.database.saveApp({
                id: existing.id, // 使用现有ID
                name: existing.name, // 保留原名称
                processName: installedApp.processName, // 更新进程名
                path: installedApp.path, // 更新路径
                category: categoryInfo.category,
                subCategory: categoryInfo.subCategory,
                iconPath: installedApp.iconPath || existing.iconPath,
                isSystemApp: this.isSystemApp(installedApp.processName, installedApp.path) ? 1 : 0,
                isWhitelist: existing.isWhitelist,
                isBlacklist: existing.isBlacklist,
              });
            }
            updatedCount++;
          } else {
            updatedCount++;
          }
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
   * 进程名不区分大小写，确保 ToDesk.exe 和 todesk.exe 生成相同的ID
   */
  private generateAppId(processName: string, path: string): string {
    const crypto = require('crypto');
    const normalizedProcessName = processName.toLowerCase();
    const normalizedPath = path.toLowerCase();
    const hash = crypto.createHash('md5').update(`${normalizedProcessName}${normalizedPath}`).digest('hex');
    return hash.substring(0, 16);
  }

  /**
   * 自动识别应用分类和子分类
   */
  private autoDetectCategoryWithSub(processName: string, path: string, name: string): { category: string; subCategory?: string } {
    const category = this.autoDetectCategory(processName, path, name);
    const subCategory = this.autoDetectSubCategory(category, processName, path, name);
    return { category, subCategory };
  }

  /**
   * 自动识别应用分类
   */
  private autoDetectCategory(processName: string, path: string, name: string): string {
    const lowerProcess = processName.toLowerCase();
    const lowerPath = path.toLowerCase();
    const lowerName = name.toLowerCase();

    // 压缩软件（优先检测，避免被误分类）
    if (
      lowerName.includes('zip') || lowerName.includes('rar') || lowerName.includes('7z') ||
      lowerName.includes('好压') || lowerName.includes('haozip') || lowerName.includes('2345好压') ||
      lowerName.includes('winrar') || lowerName.includes('winzip') || lowerName.includes('bandizip') ||
      lowerName.includes('peazip') || lowerName.includes('7-zip') || lowerProcess.includes('7z')
    ) {
      return 'Utility'; // 工具类
    }

    // 脚本工具（如AutoHotkey）
    if (
      lowerName.includes('autohotkey') || lowerProcess.includes('autohotkey') ||
      lowerName.includes('ahk') || lowerPath.includes('autohotkey')
    ) {
      return 'Development'; // 开发工具
    }

    // 2345系列应用
    if (
      lowerName.includes('2345') || lowerPath.includes('2345') ||
      lowerName.includes('好压') || lowerName.includes('浏览器') ||
      (lowerName.includes('2345') && (lowerName.includes('浏览器') || lowerName.includes('安全')))
    ) {
      // 2345浏览器归类为浏览器，其他2345应用归类为工具
      if (lowerName.includes('浏览器') || lowerName.includes('browser')) {
        return 'Browser';
      }
      return 'Utility';
    }

    // 游戏
    if (
      lowerPath.includes('games') || lowerPath.includes('steam') ||
      lowerPath.includes('epic games') || lowerPath.includes('epicgames') ||
      lowerPath.includes('gog') || lowerPath.includes('ubisoft') ||
      lowerName.includes('game') || lowerProcess.includes('game') ||
      lowerPath.includes('riot games') || lowerPath.includes('blizzard')
    ) {
      return 'Games';
    }

    // 浏览器（更精确的检测）
    if (
      lowerProcess.includes('chrome') || lowerProcess.includes('chromium') ||
      lowerProcess.includes('firefox') || lowerProcess.includes('mozilla') ||
      lowerProcess.includes('msedge') || lowerProcess.includes('edge') ||
      lowerProcess.includes('opera') || lowerProcess.includes('brave') ||
      lowerProcess.includes('vivaldi') || lowerProcess.includes('safari') ||
      lowerName.includes('chrome') || lowerName.includes('firefox') ||
      lowerName.includes('edge') || lowerName.includes('opera') ||
      lowerName.includes('browser') || lowerName.includes('浏览器')
    ) {
      return 'Browser';
    }

    // 办公软件
    if (
      lowerPath.includes('microsoft office') || lowerPath.includes('office') ||
      lowerName.includes('office') || lowerName.includes('word') ||
      lowerName.includes('excel') || lowerName.includes('powerpoint') ||
      lowerName.includes('outlook') || lowerName.includes('onenote') ||
      lowerName.includes('wps') || lowerName.includes('libreoffice') ||
      lowerName.includes('openoffice') || lowerProcess.includes('winword') ||
      lowerProcess.includes('excel') || lowerProcess.includes('powerpnt')
    ) {
      return 'Office';
    }

    // 开发工具
    if (
      lowerPath.includes('visual studio') || lowerPath.includes('jetbrains') ||
      lowerPath.includes('vscode') || lowerPath.includes('code') ||
      lowerPath.includes('android studio') || lowerPath.includes('intellij') ||
      lowerName.includes('visual studio') || lowerName.includes('vs code') ||
      lowerName.includes('developer') || lowerName.includes('ide') ||
      lowerName.includes('eclipse') || lowerName.includes('netbeans') ||
      lowerName.includes('sublime') || lowerName.includes('notepad++') ||
      lowerName.includes('vim') || lowerName.includes('emacs') ||
      lowerProcess.includes('code') || lowerProcess.includes('devenv')
    ) {
      return 'Development';
    }

    // 媒体娱乐
    if (
      lowerPath.includes('media') || lowerName.includes('player') ||
      lowerName.includes('media') || lowerName.includes('video') ||
      lowerName.includes('music') || lowerName.includes('vlc') ||
      lowerName.includes('potplayer') || lowerName.includes('kmplayer') ||
      lowerName.includes('itunes') || lowerName.includes('spotify') ||
      lowerName.includes('foobar') || lowerName.includes('winamp') ||
      lowerProcess.includes('vlc') || lowerProcess.includes('potplayer')
    ) {
      return 'Media';
    }

    // 社交沟通
    if (
      lowerName.includes('wechat') || lowerName.includes('微信') ||
      lowerName.includes('qq') || lowerName.includes('tencent') ||
      lowerName.includes('discord') || lowerName.includes('telegram') ||
      lowerName.includes('skype') || lowerName.includes('teams') ||
      lowerName.includes('slack') || lowerName.includes('zoom')
    ) {
      return 'Social';
    }

    // 教育学习
    if (
      lowerName.includes('education') || lowerName.includes('learn') ||
      lowerName.includes('course') || lowerName.includes('tutor')
    ) {
      return 'Education';
    }

    // 系统应用
    if (this.isSystemApp(processName, path)) {
      return 'System';
    }

    return 'Other';
  }

  /**
   * 自动识别子分类
   */
  private autoDetectSubCategory(category: string, processName: string, path: string, name: string): string | undefined {
    const lowerProcess = processName.toLowerCase();
    const lowerPath = path.toLowerCase();
    const lowerName = name.toLowerCase();

    switch (category) {
      case 'Games':
        if (lowerPath.includes('action') || lowerName.includes('action')) return '动作游戏';
        if (lowerPath.includes('strategy') || lowerName.includes('strategy')) return '策略游戏';
        if (lowerPath.includes('casual') || lowerName.includes('casual')) return '休闲游戏';
        return undefined;

      case 'Office':
        if (lowerName.includes('word') || lowerProcess.includes('winword')) return '文档处理';
        if (lowerName.includes('excel') || lowerProcess.includes('excel')) return '表格处理';
        if (lowerName.includes('powerpoint') || lowerProcess.includes('powerpnt')) return '演示文稿';
        return '其他办公';

      case 'Media':
        if (lowerName.includes('video') || lowerName.includes('player') || lowerProcess.includes('vlc')) return '视频播放';
        if (lowerName.includes('music') || lowerName.includes('spotify') || lowerName.includes('itunes')) return '音乐播放';
        if (lowerName.includes('image') || lowerName.includes('photo') || lowerName.includes('gimp')) return '图片处理';
        return undefined;

      case 'Development':
        if (lowerPath.includes('visual studio') || lowerName.includes('visual studio')) return 'IDE';
        if (lowerPath.includes('vscode') || lowerName.includes('code')) return '代码编辑器';
        if (lowerName.includes('git')) return '版本控制';
        return undefined;

      case 'Browser':
        if (lowerProcess.includes('chrome')) return 'Chrome';
        if (lowerProcess.includes('firefox')) return 'Firefox';
        if (lowerProcess.includes('edge')) return 'Edge';
        if (lowerProcess.includes('opera')) return 'Opera';
        return undefined;

      default:
        return undefined;
    }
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


