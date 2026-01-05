import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { AppMonitor } from './main/appMonitor';
import { Database } from './main/database';
import { AppLocker } from './main/appLocker';
import { WindowsAppScanner } from './main/windowsAppScanner';
import { EmailService } from './main/emailService';
import { createTray, updateTrayWindow } from './main/trayManager';
import { setupAutoStart } from './main/autoStart';

// 错误处理
process.on('uncaughtException', (error: Error) => {
  console.error('Uncaught Exception:', error);
  if (mainWindow && !mainWindow.isDestroyed()) {
    dialog.showErrorBox('Application Error', error.message);
  }
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

let mainWindow: BrowserWindow | null = null;
let appMonitor: AppMonitor | null = null;
let database: Database | null = null;
let appLocker: AppLocker | null = null;
let appScanner: WindowsAppScanner | null = null;
let emailService: EmailService | null = null;
let isQuitting = false;

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createWindow() {
  const fs = require('fs');
  
  // 在开发和生产环境中，preload 都在 dist-electron/preload/preload.js
  // 但在开发环境中，__dirname 是 dist-electron，所以路径应该是相对于 __dirname
  let preloadPath = isDev
    ? path.join(__dirname, 'preload/preload.js')
    : path.join(app.getAppPath(), 'dist-electron/preload/preload.js');
  
  console.log('Preload path:', preloadPath);
  console.log('isDev:', isDev);
  console.log('app.getAppPath():', app.getAppPath());
  console.log('__dirname:', __dirname);
  
  const preloadExists = fs.existsSync(preloadPath);
  console.log('Preload exists:', preloadExists);
  
  if (!preloadExists) {
    console.error('Preload file not found at:', preloadPath);
    // 尝试多个备用路径
    const altPaths = isDev
      ? [
          path.join(__dirname, 'preload/preload.js'),
          path.join(process.cwd(), 'dist-electron/preload/preload.js'),
        ]
      : [
          path.join(app.getAppPath(), 'dist-electron/preload/preload.js'),
          path.join(process.resourcesPath || '', 'app', 'dist-electron/preload/preload.js'),
          path.join(process.resourcesPath || '', 'app.asar', 'dist-electron/preload/preload.js'),
          path.join(__dirname, 'preload/preload.js'),
        ];
    
    for (const altPath of altPaths) {
      console.log('Trying alternative preload path:', altPath);
      if (fs.existsSync(altPath)) {
        console.log('Found preload at:', altPath);
        preloadPath = altPath;
        break;
      }
    }
    
    if (!fs.existsSync(preloadPath)) {
      console.error('Preload file not found in any location!');
      dialog.showErrorBox(
        'Preload 文件未找到',
        `无法找到 preload.js 文件。\n尝试的路径：\n${preloadPath}\n${altPaths.join('\n')}`
      );
    }
  }
  
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
    },
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    frame: true,
    autoHideMenuBar: true, // 隐藏菜单栏
    show: false, // 先不显示，等加载完成后再显示
    // icon: process.platform === 'win32' 
    //   ? path.join(__dirname, '../build/icon.ico')
    //   : undefined, // 图标文件不存在，使用默认图标
  });

  // 隐藏默认菜单栏（Windows/Linux）
  if (process.platform !== 'darwin') {
    mainWindow.setMenuBarVisibility(false);
  }

  // 窗口准备好后显示
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    // 生产环境：从 app 目录加载
    // 打包后的路径：resources/app.asar/dist/index.html
    const htmlPath = path.join(app.getAppPath(), 'dist', 'index.html');
    console.log('Loading HTML from:', htmlPath);
    console.log('App path:', app.getAppPath());
    console.log('__dirname:', __dirname);
    
    // 检查文件是否存在
    const fs = require('fs');
    if (fs.existsSync(htmlPath)) {
      console.log('HTML file exists, loading...');
      mainWindow.loadFile(htmlPath).catch((err) => {
        console.error('Failed to load index.html:', err);
        // 尝试多个备用路径
        const altPaths = [
          path.join(__dirname, '..', 'dist', 'index.html'),
          path.join(process.resourcesPath || '', 'app', 'dist', 'index.html'),
          path.join(process.resourcesPath || '', 'app.asar', 'dist', 'index.html'),
        ];
        
        for (const altPath of altPaths) {
          console.log('Trying alternative path:', altPath);
          if (fs.existsSync(altPath)) {
            console.log('Found HTML at alternative path:', altPath);
            mainWindow?.loadFile(altPath);
            return;
          }
        }
        
        // 如果所有路径都失败，显示错误
        dialog.showErrorBox(
          '加载失败',
          `无法找到 index.html 文件。\n尝试的路径：\n${htmlPath}\n${altPaths.join('\n')}`
        );
      });
    } else {
      console.error('HTML file not found at:', htmlPath);
      // 尝试备用路径
      const altPaths = [
        path.join(__dirname, '..', 'dist', 'index.html'),
        path.join(process.resourcesPath || '', 'app', 'dist', 'index.html'),
        path.join(process.resourcesPath || '', 'app.asar', 'dist', 'index.html'),
      ];
      
      let found = false;
      for (const altPath of altPaths) {
        console.log('Trying alternative path:', altPath);
        if (fs.existsSync(altPath)) {
          console.log('Found HTML at alternative path:', altPath);
          mainWindow.loadFile(altPath).catch((err) => {
            console.error('Failed to load from alternative path:', altPath, err);
          });
          found = true;
          break;
        }
      }
      
      if (!found) {
        dialog.showErrorBox(
          '加载失败',
          `无法找到 index.html 文件。\n尝试的路径：\n${htmlPath}\n${altPaths.join('\n')}`
        );
      }
    }
  }
  
  // 监听页面加载错误
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error('Page load failed:', {
      errorCode,
      errorDescription,
      validatedURL,
    });
    
    if (errorCode === -3) {
      // -3 通常表示网络错误或文件未找到
      console.error('File not found or network error');
      dialog.showErrorBox(
        '页面加载失败',
        `无法加载页面：${errorDescription}\nURL: ${validatedURL}`
      );
    }
  });
  
  // 监听控制台消息，帮助调试
  mainWindow.webContents.on('console-message', (_event, level, message) => {
    if (level >= 2) { // 2 = error, 3 = warning
      console.log(`[Renderer ${level}]`, message);
    }
  });

  // 处理窗口关闭事件 - 最小化到托盘而不是关闭
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
      // 更新托盘窗口引用
      updateTrayWindow(mainWindow);
      // 显示通知（如果支持）
      if (process.platform === 'win32' && mainWindow) {
        // Windows 托盘通知
        try {
          const { Notification } = require('electron');
          if (Notification.isSupported()) {
            new Notification({
              title: 'SystemListen',
              body: '应用已最小化到系统托盘',
            }).show();
          }
        } catch (e) {
          // 忽略错误
        }
      }
    } else {
      mainWindow = null;
      (global as any).mainWindow = null;
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    (global as any).mainWindow = null;
  });

  // 更新全局引用
  (global as any).mainWindow = mainWindow;
}

app.whenReady().then(async () => {
  try {
    console.log('=== SystemListen Starting ===');
    console.log('App path:', app.getAppPath());
    console.log('User data:', app.getPath('userData'));
    console.log('__dirname:', __dirname);
    console.log('isDev:', isDev);
    console.log('isPackaged:', app.isPackaged);
    console.log('resourcesPath:', process.resourcesPath);
    
    // 初始化数据库（异步）
    console.log('Creating database instance...');
    database = new Database();
    
    // 等待数据库初始化完成
    console.log('Waiting for database initialization...');
    try {
      await database['initPromise'];
      console.log('Database initialized successfully');
    } catch (dbError) {
      console.error('Database initialization failed:', dbError);
      dialog.showErrorBox('Database Error', `Failed to initialize database: ${dbError}`);
      app.quit();
      return;
    }
    
    // 初始化应用扫描器
    console.log('Initializing app scanner...');
    appScanner = new WindowsAppScanner(database);
    
    // 初始化应用监控
    console.log('Initializing app monitor...');
    appMonitor = new AppMonitor(database, emailService);
    
    // 初始化邮件服务
    console.log('Initializing email service...');
    emailService = new EmailService(database);

    // 初始化邮件服务
    console.log('Initializing email service...');
    emailService = new EmailService(database);

    // 初始化应用锁定
    console.log('Initializing app locker...');
    appLocker = new AppLocker(database, appMonitor, emailService);

    // 设置 IPC 处理器（在创建窗口之前）
    console.log('Setting up IPC handlers...');
    setupIpcHandlers();

    console.log('Creating window...');
    createWindow();

    // 应用启动后自动扫描一次（如果数据库中没有应用）
    console.log('Checking if initial scan is needed...');
    const existingApps = await database.getApps();
    if (existingApps.length === 0 && process.platform === 'win32' && appScanner) {
      console.log('No apps found in database, starting initial scan...');
      // 延迟扫描，避免阻塞窗口显示
      setTimeout(async () => {
        try {
          if (appScanner) {
            const count = await appScanner.scanAndSaveApps();
            console.log(`Initial scan completed: ${count} apps found`);
            // 通知渲染进程刷新应用列表
            if (mainWindow) {
              mainWindow.webContents.send('apps-updated', count);
            }
          }
        } catch (error) {
          console.error('Initial scan failed:', error);
        }
      }, 2000); // 延迟2秒，确保窗口已加载
    } else {
      console.log(`Found ${existingApps.length} existing apps in database, skipping initial scan`);
    }
    // 创建系统托盘
    createTray(mainWindow);
    
    // 设置自启动
    setupAutoStart();
    
    // 防止从任务管理器关闭（Windows）
    if (process.platform === 'win32') {
      preventTaskManagerKill();
    }
    
    console.log('=== SystemListen Started Successfully ===');
  } catch (error) {
    console.error('Failed to initialize app:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    dialog.showErrorBox('Initialization Error', `Failed to start application:\n\n${error}`);
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // 不退出应用，保持后台运行
  // 应用会最小化到系统托盘
  // 只有通过托盘菜单的"退出"选项才能退出
});

app.on('before-quit', () => {
  if (appMonitor) {
    appMonitor.stop();
  }
  if (database) {
    database.close();
  }
});

function setupIpcHandlers() {
  // 获取当前活动应用
  ipcMain.handle('get-active-app', async () => {
    if (!appMonitor) return null;
    return await appMonitor.getActiveApp();
  });

  // 获取所有应用列表
  ipcMain.handle('get-apps', async () => {
    if (!database) return [];
    return await database.getApps();
  });

  // 选择 exe 文件并获取应用信息
  ipcMain.handle('select-exe-file', async () => {
    if (!mainWindow) return { success: false, message: 'Main window not available' };
    
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: '选择应用程序',
        filters: [
          { name: '可执行文件', extensions: ['exe'] },
          { name: '所有文件', extensions: ['*'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        return { success: false, message: '未选择文件' };
      }

      const exePath = result.filePaths[0];
      
      // 使用 PowerShell 获取 exe 文件信息
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      // 获取文件版本信息
      const psScript = `
        $file = Get-ItemProperty -Path "${exePath.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"
        $versionInfo = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($file.FullName)
        $info = @{
          FileName = $file.Name
          FilePath = $file.FullName
          ProductName = if ($versionInfo.ProductName) { $versionInfo.ProductName } else { $file.BaseName }
          FileDescription = if ($versionInfo.FileDescription) { $versionInfo.FileDescription } else { $file.BaseName }
          IconPath = $file.FullName
        }
        $info | ConvertTo-Json -Compress
      `;

      const { stdout } = await execAsync(
        `powershell -NoProfile -ExecutionPolicy Bypass -Command "${psScript}"`,
        { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
      );

      if (stdout && stdout.trim()) {
        const fileInfo = JSON.parse(stdout.trim());
        const processName = fileInfo.FileName || path.basename(exePath);
        const appName = fileInfo.ProductName || fileInfo.FileDescription || path.basename(exePath, '.exe');
        
        return {
          success: true,
          data: {
            name: appName,
            processName: processName.toLowerCase(),
            path: exePath,
            iconPath: fileInfo.IconPath || exePath,
          }
        };
      }

      // 如果 PowerShell 失败，使用基本文件名
      const fileName = path.basename(exePath);
      return {
        success: true,
        data: {
          name: path.basename(exePath, '.exe'),
          processName: fileName.toLowerCase(),
          path: exePath,
          iconPath: exePath,
        }
      };
    } catch (error: any) {
      console.error('Error selecting exe file:', error);
      return { success: false, message: error.message || '获取文件信息失败' };
    }
  });

  // 手动添加应用
  ipcMain.handle('add-app', async (_, appData: { name: string; processName: string; path?: string; category?: string; iconPath?: string }) => {
    if (!database) return { success: false, message: 'Database not initialized' };
    try {
      // 生成应用ID（基于进程名和路径，与 appMonitor 保持一致）
      const crypto = require('crypto');
      const normalizedProcessName = appData.processName.toLowerCase();
      const normalizedPath = (appData.path || '').toLowerCase();
      // 使用与 appMonitor 相同的生成方式（不包含下划线）
      const appId = crypto.createHash('md5').update(`${normalizedProcessName}${normalizedPath}`).digest('hex').substring(0, 16);

      // 检查是否已存在
      const existing = await database.getAppById(appId);
      if (existing) {
        return { success: false, message: '应用已存在（相同的进程名和路径）' };
      }

      // 保存应用
      const success = await database.saveApp({
        id: appId,
        name: appData.name,
        processName: normalizedProcessName,
        path: appData.path || '',
        category: appData.category || 'Other',
        iconPath: appData.iconPath || appData.path || undefined,
        isSystemApp: 0,
        isWhitelist: 0,
        isBlacklist: 0,
      });

      if (success) {
        // 添加到进程映射表
        await database.addAppProcess(appId, normalizedProcessName, true);
        return { success: true, message: '应用添加成功' };
      }
      return { success: false, message: '添加失败' };
    } catch (error: any) {
      console.error('Error adding app:', error);
      return { success: false, message: error.message || '添加失败' };
    }
  });

      // 扫描 Windows 应用
      ipcMain.handle('scan-windows-apps', async () => {
        if (!appScanner) return { success: false, count: 0, message: 'App scanner not initialized' };
        try {
          console.log('Manual scan triggered by user');
          // 先清理重复的应用
          if (database) {
            const cleanedCount = await database.cleanDuplicateApps();
            console.log(`清理了 ${cleanedCount} 个重复应用`);
          }
          const count = await appScanner.scanAndSaveApps();
          // 扫描后再次清理，确保没有重复
          if (database) {
            const finalCleanedCount = await database.cleanDuplicateApps();
            console.log(`扫描后清理了 ${finalCleanedCount} 个重复应用`);
          }
          return { success: true, count, message: `成功扫描并保存 ${count} 个应用` };
        } catch (error) {
          console.error('Error scanning apps:', error);
          const errorMessage = error instanceof Error ? error.message : String(error);
          return { success: false, count: 0, message: `扫描失败: ${errorMessage}` };
        }
      });

      // 清理重复应用
      ipcMain.handle('clean-duplicate-apps', async () => {
        if (!database) return { success: false, count: 0, message: 'Database not initialized' };
        try {
          const count = await database.cleanDuplicateApps();
          return { success: true, count, message: `成功清理 ${count} 个重复应用` };
        } catch (error) {
          console.error('Error cleaning duplicate apps:', error);
          return { success: false, count: 0, message: `清理失败: ${error}` };
        }
      });

      // 清空所有应用
      ipcMain.handle('clear-all-apps', async () => {
        if (!database) return { success: false, message: 'Database not initialized' };
        try {
          const success = await database.clearAllApps();
          return { success, message: success ? '已清空所有应用数据' : '清空失败' };
        } catch (error) {
          console.error('Error clearing apps:', error);
          return { success: false, message: `清空失败: ${error}` };
        }
      });

  // 获取应用使用统计
  ipcMain.handle('get-usage-stats', async (_, startDate: string, endDate: string) => {
    if (!database) return [];
    return await database.getUsageStats(startDate, endDate);
  });

  // 更新应用分类
  ipcMain.handle('update-app-category', async (_, appId: string, category: string, subCategory?: string) => {
    if (!database) return false;
    return await database.updateAppCategory(appId, category, subCategory);
  });

  // 批量更新应用分类
  ipcMain.handle('batch-update-app-category', async (_, appIds: string[], category: string, subCategory?: string) => {
    if (!database) return false;
    return await database.batchUpdateAppCategory(appIds, category, subCategory);
  });

  // 获取分类列表
  ipcMain.handle('get-categories', async () => {
    if (!database) return [];
    return await database.getCategories();
  });

  // 设置限制规则
  ipcMain.handle('set-restriction-rule', async (_, rule: any) => {
    if (!database) return false;
    return await database.saveRestrictionRule(rule);
  });

  // 获取限制规则
  ipcMain.handle('get-restriction-rules', async () => {
    if (!database) return [];
    return await database.getRestrictionRules();
  });

  // 获取应用限制统计
  ipcMain.handle('get-app-restriction-stats', async (_, appId: string, ruleId: number) => {
    if (!database) return null;
    try {
      const rules = await database.getRestrictionRules();
      const rule = rules.find(r => r.id === ruleId);
      if (!rule) return null;
      
      if (rule.ruleType === 'app' && rule.appId === appId) {
        return await database.getAppRestrictionStats(appId, rule);
      }
      return null;
    } catch (error) {
      console.error('Error getting app restriction stats:', error);
      return null;
    }
  });

  // 获取分类限制统计
  ipcMain.handle('get-category-restriction-stats', async (_, category: string, ruleId: number) => {
    if (!database) return null;
    try {
      const rules = await database.getRestrictionRules();
      const rule = rules.find(r => r.id === ruleId);
      if (!rule) return null;
      
      if (rule.ruleType === 'category' && rule.category === category) {
        return await database.getCategoryRestrictionStats(category, rule);
      }
      return null;
    } catch (error) {
      console.error('Error getting category restriction stats:', error);
      return null;
    }
  });

  // 删除限制规则
  ipcMain.handle('delete-restriction-rule', async (_, ruleId: number) => {
    if (!database) return false;
    return await database.deleteRestrictionRule(ruleId);
  });

  // 锁定应用
  ipcMain.handle('lock-app', async (_, appId: string) => {
    if (!appLocker) return false;
    return await appLocker.lockApp(appId);
  });

  // 获取应用使用时长（今日）
  ipcMain.handle('get-today-usage', async (_, appId?: string) => {
    if (!database) return [];
    return await database.getTodayUsage(appId);
  });

  // 获取应用使用日志
  ipcMain.handle('get-app-usage-logs', async (_, appId: string, limit?: number) => {
    if (!database) return [];
    return await database.getAppUsageLogs(appId, limit || 100);
  });

  // 解锁应用
  ipcMain.handle('unlock-app', async (_, appId: string, username: string, password: string) => {
    // 验证密码
    if (database) {
      const user = await database.verifyUser(username, password);
      if (user) {
        if (appLocker) {
          await (appLocker as any).unlockApp(appId);
        }
        return true;
      }
    }
    return false;
  });

  // ==================== 用户管理 IPC 处理器 ====================

  // 用户登录
  ipcMain.handle('user-login', async (_, username: string, password: string) => {
    if (!database) return { success: false, message: 'Database not initialized' };
    try {
      const user = await database.verifyUser(username, password);
      if (user) {
        // 记录登录日志
        await database.addUserActivityLog(user.id, user.username, 'login', '用户登录系统');
        return { success: true, user: { id: user.id, username: user.username, role: user.role } };
      } else {
        // 记录登录失败日志（尝试登录但失败）
        await database.addUserActivityLog(0, username, 'login_failed', '登录失败：用户名或密码错误');
      }
      return { success: false, message: 'Invalid username or password' };
    } catch (error) {
      console.error('Error during login:', error);
      return { success: false, message: 'Login failed' };
    }
  });

  // 获取所有用户
  ipcMain.handle('get-users', async () => {
    if (!database) return [];
    return await database.getUsers();
  });

  // 创建用户
  ipcMain.handle('create-user', async (_, username: string, password: string, role: 'super_admin' | 'operator', currentUserId?: number, email?: string) => {
    if (!database) return { success: false, message: 'Database not initialized' };
    try {
      const userId = await database.createUser(username, password, role, email);
      if (userId) {
        // 记录操作日志
        if (currentUserId) {
          const currentUser = await database.getUserById(currentUserId);
          if (currentUser) {
            await database.addUserActivityLog(
              currentUserId,
              currentUser.username,
              'create_user',
              `创建用户: ${username} (${role === 'super_admin' ? '超管' : '操作员'})`
            );
          }
        }
        return { success: true, userId };
      }
      return { success: false, message: 'Failed to create user' };
    } catch (error: any) {
      return { success: false, message: error.message || 'Failed to create user' };
    }
  });

  // 更新用户密码
  ipcMain.handle('update-user-password', async (_, userId: number, newPassword: string, currentUserId?: number) => {
    if (!database) return { success: false, message: 'Database not initialized' };
    try {
      const user = await database.getUserById(userId);
      const success = await database.updateUserPassword(userId, newPassword);
      if (success && currentUserId) {
        // 记录操作日志
        const currentUser = await database.getUserById(currentUserId);
        if (currentUser) {
          const action = currentUserId === userId ? 'change_password' : 'update_user';
          const details = currentUserId === userId 
            ? '修改自己的密码' 
            : `修改用户 ${user?.username} 的密码`;
          await database.addUserActivityLog(currentUserId, currentUser.username, action, details);
        }
      }
      return { success, message: success ? 'Password updated successfully' : 'Failed to update password' };
    } catch (error: any) {
      return { success: false, message: error.message || 'Failed to update password' };
    }
  });

  // 更新用户角色
  ipcMain.handle('update-user-role', async (_, userId: number, role: 'super_admin' | 'operator', currentUserId?: number) => {
    if (!database) return { success: false, message: 'Database not initialized' };
    try {
      const user = await database.getUserById(userId);
      const success = await database.updateUserRole(userId, role);
      if (success && currentUserId) {
        // 记录操作日志
        const currentUser = await database.getUserById(currentUserId);
        if (currentUser) {
          await database.addUserActivityLog(
            currentUserId,
            currentUser.username,
            'update_role',
            `更新用户 ${user?.username} 的角色为: ${role === 'super_admin' ? '超管' : '操作员'}`
          );
        }
      }
      return { success, message: success ? 'Role updated successfully' : 'Failed to update role' };
    } catch (error: any) {
      return { success: false, message: error.message || 'Failed to update role' };
    }
  });

  // 删除用户
  ipcMain.handle('delete-user', async (_, userId: number, currentUserId?: number) => {
    if (!database) return { success: false, message: 'Database not initialized' };
    try {
      const user = await database.getUserById(userId);
      const success = await database.deleteUser(userId);
      if (success && currentUserId) {
        // 记录操作日志
        const currentUser = await database.getUserById(currentUserId);
        if (currentUser) {
          await database.addUserActivityLog(
            currentUserId,
            currentUser.username,
            'delete_user',
            `删除用户: ${user?.username}`
          );
        }
      }
      return { success, message: success ? 'User deleted successfully' : 'Failed to delete user' };
    } catch (error: any) {
      return { success: false, message: error.message || 'Failed to delete user' };
    }
  });

  // 获取密码历史
  ipcMain.handle('get-password-history', async (_, userId: number) => {
    if (!database) return [];
    return await database.getPasswordHistory(userId);
  });

  // 获取用户操作日志
  ipcMain.handle('get-user-activity-logs', async (_, limit?: number, userId?: number) => {
    if (!database) return [];
    return await database.getUserActivityLogs(limit || 50, userId);
  });

      // 获取应用使用趋势
      ipcMain.handle('get-usage-trend', async (_, days: number) => {
        if (!database) return [];
        return await database.getUsageTrend(days);
      });

      // 获取所有进程
      ipcMain.handle('get-processes', async () => {
        try {
          const si = require('systeminformation');
          const processes = await si.processes();
          return processes.list.map((p: any) => ({
            pid: p.pid,
            name: p.name,
            cpu: p.cpu || 0,
            mem: p.mem || 0,
            path: p.path || '',
          }));
        } catch (error) {
          console.error('Error getting processes:', error);
          return [];
        }
      });

      // 启动应用
      ipcMain.handle('launch-app', async (_, appId: string) => {
        if (!database) return { success: false, message: 'Database not initialized' };
        try {
          const app = await database.getAppById(appId);
          if (!app) {
            return { success: false, message: '应用不存在' };
          }

          const { spawn, exec } = require('child_process');
          const path = require('path');
          const fs = require('fs');

          // 尝试启动应用
          let exePath = app.path;
          
          // 如果路径是目录，尝试查找可执行文件
          if (exePath && fs.existsSync(exePath) && fs.statSync(exePath).isDirectory()) {
            const exeName = app.processName.replace(/\.exe$/i, '');
            const possiblePaths = [
              path.join(exePath, `${exeName}.exe`),
              path.join(exePath, `${exeName}.EXE`),
              path.join(exePath, 'bin', `${exeName}.exe`),
              path.join(exePath, app.processName),
            ];
            
            for (const possiblePath of possiblePaths) {
              if (fs.existsSync(possiblePath) && fs.statSync(possiblePath).isFile()) {
                exePath = possiblePath;
                break;
              }
            }
          }

          // 验证路径是否存在
          if (!exePath || !fs.existsSync(exePath)) {
            return { success: false, message: `应用路径不存在: ${app.path || app.processName}` };
          }

          // 确保是文件而不是目录
          if (fs.statSync(exePath).isDirectory()) {
            return { success: false, message: `路径是目录而不是可执行文件: ${exePath}` };
          }

          // Windows: 使用 execFile 直接执行 exe 文件，这是最可靠的方式
          if (process.platform === 'win32') {
            const { execFile } = require('child_process');
            // execFile 可以直接执行 exe 文件，不需要通过 cmd
            execFile(exePath, [], {
              detached: true,
              stdio: 'ignore',
              windowsHide: true,
            }, (error: any) => {
              if (error) {
                console.error('Error launching app:', error);
                // 如果 execFile 失败，尝试使用 start 命令作为备选
                exec(`start "" "${exePath}"`, {
                  detached: true,
                  windowsHide: true,
                });
              }
            });
          } else {
            // macOS/Linux: 直接执行
            spawn(exePath, [], {
              detached: true,
              stdio: 'ignore',
            });
          }

          // 发送应用启动通知（异步，不阻塞）
          if (emailService) {
            emailService.sendAppLaunchNotification(app.name, app.id).catch(err => {
              console.error('Failed to send app launch notification:', err);
            });
          }

          return { success: true, message: '应用已启动' };
        } catch (error) {
          console.error('Error launching app:', error);
          const errorMessage = error instanceof Error ? error.message : String(error);
          return { success: false, message: `启动失败: ${errorMessage}` };
        }
      });

      // 删除应用
      ipcMain.handle('delete-app', async (_, appId: string) => {
        if (!database) return { success: false, message: 'Database not initialized' };
        try {
          const success = await database.deleteApp(appId);
          return { success, message: success ? '应用已删除' : '删除失败' };
        } catch (error) {
          console.error('Error deleting app:', error);
          return { success: false, message: `删除失败: ${error}` };
        }
      });

      // 获取邮件配置
      ipcMain.handle('get-email-config', async () => {
        if (!database) return null;
        return await database.getEmailConfig();
      });

      // 设置邮件配置
      ipcMain.handle('set-email-config', async (_, config: any) => {
        try {
          if (!database) {
            console.error('[set-email-config] Database not initialized');
            return false;
          }
          console.log('[set-email-config] Saving config:', { ...config, smtpPassword: '***' });
          const result = await database.setEmailConfig(config);
          console.log('[set-email-config] Result:', result);
          return result;
        } catch (error) {
          console.error('[set-email-config] Error:', error);
          return false;
        }
      });

      // 测试邮件服务器连接
      ipcMain.handle('test-email-connection', async (_, config: any) => {
        try {
          if (!emailService) {
            console.error('[test-email-connection] Email service not initialized');
            return { success: false, message: '邮件服务未初始化，请重启应用' };
          }
          console.log('[test-email-connection] Testing with config:', { ...config, smtpPassword: '***' });
          const result = await emailService.testEmailConnection(config);
          console.log('[test-email-connection] Result:', result);
          return result;
        } catch (error: any) {
          console.error('[test-email-connection] Error:', error);
          return { success: false, message: `测试连接失败: ${error.message || error}` };
        }
      });

      // 发送测试邮件
      ipcMain.handle('send-test-email', async (_, config: any, toEmail: string) => {
        try {
          if (!emailService) {
            console.error('[send-test-email] Email service not initialized');
            return { success: false, message: '邮件服务未初始化，请重启应用' };
          }
          console.log('[send-test-email] Sending to:', toEmail);
          console.log('[send-test-email] Using config:', { ...config, smtpPassword: '***' });
          const result = await emailService.sendTestEmail(config, toEmail);
          console.log('[send-test-email] Result:', result);
          return result;
        } catch (error: any) {
          console.error('[send-test-email] Error:', error);
          return { success: false, message: `发送测试邮件失败: ${error.message || error}` };
        }
      });

      // 更新用户邮箱
      ipcMain.handle('update-user-email', async (_, userId: number, email: string) => {
        if (!database) return false;
        return await database.updateUserEmail(userId, email);
      });
}

// 防止从任务管理器关闭（Windows）
function preventTaskManagerKill() {
  try {
    // 监听进程退出信号，但不真正退出
    process.on('SIGTERM', () => {
      console.log('Received SIGTERM, preventing termination');
      // 不退出，继续运行
    });

    process.on('SIGINT', () => {
      console.log('Received SIGINT, preventing termination');
      // 不退出，继续运行
    });

    // 尝试隐藏进程（需要管理员权限）
    // 注意：这只是一个基本的防护，真正的防护需要更复杂的实现
    // 可以考虑使用Windows服务或者更底层的防护机制
    console.log('Task manager kill prevention enabled (basic)');
    
    // 设置应用不可被任务管理器结束（需要管理员权限）
    // 这是一个简单的实现，真正的防护需要更复杂的机制
    if (process.platform === 'win32') {
      // Windows: 可以尝试设置进程优先级或使用其他防护机制
      try {
        // 使用 os 模块设置优先级（需要管理员权限）
        const os = require('os');
        if (os.setPriority && typeof os.setPriority === 'function') {
          os.setPriority(process.pid, os.constants.priority.PRIORITY_HIGH);
        }
      } catch (e) {
        // 如果没有权限，忽略错误
        console.log('Cannot set process priority (may need admin rights)');
      }
    }
  } catch (error) {
    console.error('Failed to setup task manager kill prevention:', error);
  }
}

