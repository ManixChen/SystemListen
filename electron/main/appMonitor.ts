import activeWin from 'active-win';
import si from 'systeminformation';
import { Database } from './database';

export interface ActiveApp {
  id: string;
  name: string;
  processName: string;
  path: string;
  startTime: number;
  cpuUsage?: number;
  memoryUsage?: number;
}

export class AppMonitor {
  private database: Database;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private currentApp: ActiveApp | null = null;
  private currentLogId: number | null = null;
  private monitoringIntervalMs: number = 3000; // 默认3秒
  private activeWinAvailable: boolean = true; // 标记 active-win 是否可用

  constructor(database: Database) {
    this.database = database;
    // 检查 active-win 是否可用
    this.checkActiveWinAvailability();
    this.startMonitoring();
  }

  private async checkActiveWinAvailability() {
    try {
      // 尝试导入 active-win，如果失败则标记为不可用
      await activeWin();
      this.activeWinAvailable = true;
      console.log('active-win module is available');
    } catch (error) {
      this.activeWinAvailable = false;
      console.warn('active-win module not available, monitoring will be disabled:', error);
    }
  }

  async getActiveApp(): Promise<ActiveApp | null> {
    // 如果 active-win 不可用，直接返回 null
    if (!this.activeWinAvailable) {
      return null;
    }

    try {
      const window = await activeWin();
      if (!window) {
        return null;
      }

      // 处理不同平台的 owner 类型
      const owner = window.owner as any;
      const processName = owner.processName || owner.bundleId || '';
      const appName = owner.name || processName;
      const appPath = owner.path || '';

      // 生成应用ID（基于进程名）
      const appId = this.generateAppId(processName, appPath);

      // 检查数据库中是否已有该应用
      let app = await this.database.getAppById(appId);
      if (!app) {
        // 自动识别分类
        const category = this.autoDetectCategory(processName, appPath, appName);
        
        // 保存新应用
        await this.database.saveApp({
          id: appId,
          name: appName,
          processName,
          path: appPath,
          category,
          isSystemApp: this.isSystemApp(processName, appPath) ? 1 : 0,
          isWhitelist: 0,
          isBlacklist: 0,
        });
        app = await this.database.getAppById(appId);
      }

      if (!app) {
        return null;
      }

      // 获取进程信息
      const processInfo = await this.getProcessInfo(processName);

      return {
        id: app.id,
        name: app.name,
        processName: app.processName,
        path: app.path,
        startTime: Date.now(),
        cpuUsage: processInfo?.cpu,
        memoryUsage: processInfo?.mem,
      };
    } catch (error) {
      console.error('Error getting active app:', error);
      return null;
    }
  }

  private async getProcessInfo(processName: string): Promise<{ cpu: number; mem: number } | null> {
    try {
      const processes = await si.processes();
      const process = processes.list.find(
        (p) => p.name.toLowerCase() === processName.toLowerCase()
      );
      if (process) {
        return {
          cpu: process.cpu || 0,
          mem: process.mem || 0,
        };
      }
    } catch (error) {
      console.error('Error getting process info:', error);
    }
    return null;
  }

  private startMonitoring() {
    this.monitoringInterval = setInterval(async () => {
      try {
        const activeApp = await this.getActiveApp();
        
        if (activeApp) {
          // 如果切换了应用，结束上一个记录
          if (this.currentApp && this.currentApp.id !== activeApp.id) {
            await this.endCurrentLog();
          }

          // 如果是新应用或首次启动，开始新记录
          if (!this.currentApp || this.currentApp.id !== activeApp.id) {
            await this.startNewLog(activeApp);
          }

          // 更新当前应用信息
          this.currentApp = activeApp;
        } else {
          // 没有活动应用，结束当前记录
          if (this.currentApp) {
            await this.endCurrentLog();
            this.currentApp = null;
          }
        }
      } catch (error) {
        // 忽略监控错误，避免中断监控循环
        console.error('Error in monitoring loop:', error);
      }
    }, this.monitoringIntervalMs);
  }

  private async startNewLog(app: ActiveApp) {
    const today = new Date().toISOString().split('T')[0];
    const logId = await this.database.saveUsageLog({
      appId: app.id,
      startTime: Date.now(),
      date: today,
      cpuUsage: app.cpuUsage,
      memoryUsage: app.memoryUsage,
    });
    this.currentLogId = logId;
  }

  private async endCurrentLog() {
    if (this.currentLogId && this.currentApp) {
      const endTime = Date.now();
      const startTime = this.currentApp.startTime;
      const duration = Math.floor((endTime - startTime) / 1000); // 秒

      await this.database.updateUsageLog(this.currentLogId, endTime, duration);
      this.currentLogId = null;
    }
  }

  private generateAppId(processName: string, path: string): string {
    // 使用进程名和路径的哈希生成唯一ID
    const crypto = require('crypto');
    const hash = crypto.createHash('md5').update(`${processName}${path}`).digest('hex');
    return hash.substring(0, 16);
  }

  private autoDetectCategory(
    processName: string,
    path: string,
    name: string
  ): string {
    const lowerProcessName = processName.toLowerCase();
    const lowerPath = path.toLowerCase();
    const lowerName = name.toLowerCase();

    // 游戏检测
    if (
      lowerPath.includes('games') ||
      lowerPath.includes('steam') ||
      lowerPath.includes('epic') ||
      lowerName.includes('game') ||
      lowerProcessName.includes('game')
    ) {
      return 'Games';
    }

    // 办公软件检测
    if (
      lowerProcessName.includes('word') ||
      lowerProcessName.includes('excel') ||
      lowerProcessName.includes('powerpoint') ||
      lowerProcessName.includes('wps') ||
      lowerProcessName.includes('office')
    ) {
      return 'Office';
    }

    // 浏览器检测
    if (
      lowerProcessName.includes('chrome') ||
      lowerProcessName.includes('firefox') ||
      lowerProcessName.includes('edge') ||
      lowerProcessName.includes('safari') ||
      lowerProcessName.includes('opera')
    ) {
      return 'Browser';
    }

    // 开发工具检测
    if (
      lowerProcessName.includes('code') ||
      lowerProcessName.includes('studio') ||
      lowerProcessName.includes('idea') ||
      lowerPath.includes('developer')
    ) {
      return 'Development';
    }

    // 媒体娱乐检测
    if (
      lowerProcessName.includes('vlc') ||
      lowerProcessName.includes('media') ||
      lowerProcessName.includes('player') ||
      lowerProcessName.includes('spotify')
    ) {
      return 'Media';
    }

    // 社交沟通检测
    if (
      lowerProcessName.includes('wechat') ||
      lowerProcessName.includes('qq') ||
      lowerProcessName.includes('discord') ||
      lowerProcessName.includes('telegram')
    ) {
      return 'Social';
    }

    // 系统应用检测
    if (
      lowerPath.includes('system32') ||
      lowerPath.includes('windows') ||
      lowerPath.includes('system') ||
      lowerProcessName.includes('system')
    ) {
      return 'System';
    }

    return 'Other';
  }

  private isSystemApp(processName: string, path: string): boolean {
    const lowerPath = path.toLowerCase();
    return (
      lowerPath.includes('system32') ||
      lowerPath.includes('windows') ||
      lowerPath.includes('system') ||
      processName.includes('system')
    );
  }

  stop() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    this.endCurrentLog();
  }

  setMonitoringInterval(ms: number) {
    this.monitoringIntervalMs = ms;
    if (this.monitoringInterval) {
      this.stop();
      this.startMonitoring();
    }
  }
}

