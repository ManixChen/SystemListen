import { Tray, Menu, nativeImage, app, BrowserWindow } from 'electron';
import path from 'path';

let tray: Tray | null = null;
let mainWindow: BrowserWindow | null = null;

export function createTray(window: BrowserWindow | null) {
  mainWindow = window;
  
  try {
    // 创建托盘图标路径
    let iconPath: string;
    if (process.platform === 'win32') {
      iconPath = path.join(__dirname, '../../build/icon.ico');
      if (!require('fs').existsSync(iconPath)) {
        iconPath = path.join(__dirname, '../../build/icon.png');
      }
    } else {
      iconPath = path.join(__dirname, '../../build/icon.png');
    }

    // 如果图标文件不存在，创建一个简单的默认图标
    let trayIcon: Electron.NativeImage;
    if (require('fs').existsSync(iconPath)) {
      trayIcon = nativeImage.createFromPath(iconPath);
    } else {
      // 创建一个16x16的简单图标
      const image = nativeImage.createEmpty();
      trayIcon = image;
    }

    tray = new Tray(trayIcon);
    
    const contextMenu = Menu.buildFromTemplate([
      {
        label: '显示窗口',
        click: () => {
          if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      {
        label: '隐藏窗口',
        click: () => {
          mainWindow?.hide();
        },
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          app.quit();
        },
      },
    ]);

    tray.setToolTip('SystemListen - 应用监控系统');
    tray.setContextMenu(contextMenu);
    
    // 双击托盘图标显示/隐藏窗口
    tray.on('double-click', () => {
      if (mainWindow) {
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
        }
      }
    });

    console.log('System tray created successfully');
    return tray;
  } catch (error) {
    console.error('Failed to create system tray:', error);
    return null;
  }
}

export function updateTrayWindow(window: BrowserWindow | null) {
  mainWindow = window;
}

export function destroyTray() {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}

