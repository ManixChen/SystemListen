import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { AppMonitor } from './main/appMonitor';
import { Database } from './main/database';
import { AppLocker } from './main/appLocker';

// 错误处理
process.on('uncaughtException', (error) => {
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

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createWindow() {
  // 在开发和生产环境中，preload 都在 dist-electron/preload/preload.js
  // 但在开发环境中，__dirname 是 dist-electron，所以路径应该是相对于 __dirname
  const preloadPath = isDev
    ? path.join(__dirname, 'preload/preload.js')
    : path.join(app.getAppPath(), 'dist-electron/preload/preload.js');
  
  console.log('Preload path:', preloadPath);
  console.log('Preload exists:', require('fs').existsSync(preloadPath));
  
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
    titleBarStyle: 'default',
    show: false, // 先不显示，等加载完成后再显示
  });

  // 窗口准备好后显示
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    // 生产环境：从 app 目录加载
    const htmlPath = path.join(app.getAppPath(), 'dist', 'index.html');
    mainWindow.loadFile(htmlPath).catch((err) => {
      console.error('Failed to load index.html:', err);
      // 尝试备用路径
      const altPath = path.join(__dirname, '..', 'dist', 'index.html');
      mainWindow?.loadFile(altPath);
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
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
    
    // 初始化应用监控
    console.log('Initializing app monitor...');
    appMonitor = new AppMonitor(database);
    
    // 初始化应用锁定
    console.log('Initializing app locker...');
    appLocker = new AppLocker(database, appMonitor);

    console.log('Creating window...');
    createWindow();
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

  // 设置 IPC 处理器
  setupIpcHandlers();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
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

  // 获取应用使用趋势
  ipcMain.handle('get-usage-trend', async (_, days: number) => {
    if (!database) return [];
    return await database.getUsageTrend(days);
  });
}

