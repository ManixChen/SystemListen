import { app } from 'electron';
import { exec } from 'child_process';

/**
 * 设置应用自启动
 */
export function setupAutoStart() {
  try {
    if (process.platform === 'win32') {
      // Windows: 使用注册表设置自启动
      const appPath = app.getPath('exe');
      const appName = app.getName();
      
      // 检查是否已经设置自启动
      exec(`reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "${appName}"`, (error: any) => {
        if (error) {
          // 未设置，添加自启动
          const regCommand = `reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "${appName}" /t REG_SZ /d "${appPath}" /f`;
          exec(regCommand, (err: any) => {
            if (err) {
              console.error('Failed to set auto-start:', err);
            } else {
              console.log('Auto-start enabled successfully');
            }
          });
        } else {
          console.log('Auto-start already enabled');
        }
      });
    } else if (process.platform === 'darwin') {
      // macOS: 使用 launchd
      app.setLoginItemSettings({
        openAtLogin: true,
        openAsHidden: false,
      });
      console.log('Auto-start enabled for macOS');
    } else {
      // Linux: 使用 .desktop 文件
      app.setLoginItemSettings({
        openAtLogin: true,
      });
      console.log('Auto-start enabled for Linux');
    }
  } catch (error) {
    console.error('Failed to setup auto-start:', error);
  }
}

/**
 * 检查自启动是否已启用
 */
export function isAutoStartEnabled(): boolean {
  try {
    return app.getLoginItemSettings().openAtLogin;
  } catch (error) {
    console.error('Failed to check auto-start status:', error);
    return false;
  }
}

