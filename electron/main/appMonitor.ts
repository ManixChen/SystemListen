import activeWin from 'active-win';
import si from 'systeminformation';
import { Database } from './database';
import { EmailService } from './emailService';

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
  private emailService: EmailService | null;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private processCheckInterval: NodeJS.Timeout | null = null;
  private currentApp: ActiveApp | null = null;
  private currentLogId: number | null = null;
  private monitoringIntervalMs: number = 3000; // 默认3秒
  private processCheckIntervalMs: number = 2000; // 进程检查间隔2秒
  private activeWinAvailable: boolean = true; // 标记 active-win 是否可用
  private trackedProcesses: Map<string, { appId: string; pid: number }> = new Map(); // 进程名_PID -> 应用信息
  private appSessions: Map<string, { logId: number; startTime: number; processCount: number }> = new Map(); // 应用ID -> 会话信息
  private lastAppLaunchNotification: Map<string, number> = new Map(); // 应用ID -> 上次发送通知的时间，避免重复发送

  constructor(database: Database, emailService?: EmailService | null) {
    this.database = database;
    this.emailService = emailService || null;
    // 检查 active-win 是否可用
    this.checkActiveWinAvailability();
    // 延迟启动监控，确保数据库已初始化
    this.initializeMonitoring();
  }

  private retryTimeout: NodeJS.Timeout | null = null;

  private async initializeMonitoring() {
    try {
      // 等待数据库初始化完成
      await this.database['initPromise'];
      // 清理旧的进程监控记录
      await this.database.clearProcessMonitor();
      // 初始化已运行的进程
      await this.initializeRunningProcesses();
      // 开始监控
      this.startMonitoring();
      this.startProcessMonitoring();
    } catch (error) {
      console.error('[AppMonitor] Failed to initialize monitoring:', error);
      // 即使初始化失败，也尝试启动监控（可能数据库稍后会可用）
      if (this.retryTimeout) {
        clearTimeout(this.retryTimeout);
      }
      this.retryTimeout = setTimeout(() => {
        this.startMonitoring();
        this.startProcessMonitoring();
        this.retryTimeout = null;
      }, 5000);
    }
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
      const appPath = owner.path || '';
      const windowTitle = window.title || '';
      const appName = owner.name || processName;

      if (!processName) {
        return null;
      }

      // 生成应用ID（基于进程名和路径）
      const appId = this.generateAppId(processName, appPath);

      // 先检查数据库中是否已有该应用
      let app = await this.database.getAppById(appId);
      
      // 如果数据库中没有，尝试通过进程名查找（可能应用名称不同但进程名相同）
      if (!app) {
        app = await this.database.getAppByProcessName(processName);
      }

      // 如果仍然找不到，检查是否是主应用，如果是则自动添加到数据库
      if (!app) {
        const isMain = this.isMainApplication(processName, windowTitle, appPath);
        
        // 如果是主应用，自动添加到数据库以便监控
        if (isMain) {
          const category = this.autoDetectCategory(processName, appPath, appName);
          
          // 自动保存到数据库以便监控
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
          
          if (app) {
            console.log(`[AppMonitor] Auto-added app to database: ${appName} (${processName})`);
          }
        }
      }

      // 如果应用已经在数据库中（无论是扫描的还是自动添加的），都允许监控
      // 这样可以确保用户手动添加的应用也能被监控
      if (!app) {
        // 应用不在数据库中且不是主应用，跳过监控
        return null;
      }

      // 获取进程信息
      const processInfo = await this.getProcessInfo(processName);

      return {
        id: app.id,
        name: app.name,
        processName: app.processName,
        path: app.path,
        startTime: Date.now(), // 这个值会在监控循环中被正确设置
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
            console.log(`[AppMonitor] App switched from ${this.currentApp.name} to ${activeApp.name}`);
            await this.endCurrentLog();
          }

          // 如果是新应用或首次启动，开始新记录
          if (!this.currentApp || this.currentApp.id !== activeApp.id) {
            // 设置会话开始时间（只在首次检测到时设置）
            activeApp.startTime = Date.now();
            console.log(`[AppMonitor] Starting to monitor app: ${activeApp.name} (${activeApp.processName})`);
            await this.startNewLog(activeApp);
          }

          // 更新当前应用信息（但保持 startTime 不变）
          if (this.currentApp && this.currentApp.id === activeApp.id) {
            // 只更新 CPU 和内存使用率，不更新 startTime
            this.currentApp.cpuUsage = activeApp.cpuUsage;
            this.currentApp.memoryUsage = activeApp.memoryUsage;
          } else {
            // 新应用，保存完整信息
            this.currentApp = activeApp;
          }
        } else {
          // 没有活动应用，结束当前记录
          if (this.currentApp) {
            console.log(`[AppMonitor] Stopping monitoring app: ${this.currentApp.name}`);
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
    console.log(`[AppMonitor] Started usage log for app: ${app.name}, logId: ${logId}`);
  }

  private async endCurrentLog() {
    if (this.currentLogId && this.currentApp) {
      const endTime = Date.now();
      const startTime = this.currentApp.startTime;
      const duration = Math.floor((endTime - startTime) / 1000); // 秒

      await this.database.updateUsageLog(this.currentLogId, endTime, duration);
      console.log(`[AppMonitor] Ended usage log for app: ${this.currentApp.name}, duration: ${duration}s`);
      this.currentLogId = null;
    }
  }

  private generateAppId(processName: string, path: string): string {
    // 使用进程名和路径的哈希生成唯一ID
    // 进程名不区分大小写，确保 ToDesk.exe 和 todesk.exe 生成相同的ID
    const crypto = require('crypto');
    const normalizedProcessName = processName.toLowerCase();
    const normalizedPath = path.toLowerCase();
    const hash = crypto.createHash('md5').update(`${normalizedProcessName}${normalizedPath}`).digest('hex');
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

  /**
   * 判断是否是主应用（排除辅助进程和系统窗口）
   */
  private isMainApplication(processName: string, windowTitle: string, appPath: string): boolean {
    const lowerProcessName = processName.toLowerCase();
    const lowerTitle = windowTitle.toLowerCase();
    const lowerPath = appPath.toLowerCase();

    // 排除系统进程
    const systemProcesses = [
      'dwm.exe',
      'explorer.exe',
      'winlogon.exe',
      'csrss.exe',
      'smss.exe',
      'services.exe',
      'lsass.exe',
      'svchost.exe',
      'taskhost.exe',
      'taskhostw.exe',
      'runtimebroker.exe',
      'dllhost.exe',
      'conhost.exe',
      'sihost.exe',
      'searchindexer.exe',
      'searchprotocolhost.exe',
      'audiodg.exe',
      'fontdrvhost.exe',
    ];

    if (systemProcesses.some(sp => lowerProcessName === sp)) {
      return false;
    }

    // 排除辅助进程（通常包含 Helper, Service, Background 等关键词）
    const auxiliaryKeywords = [
      'helper',
      'service',
      'background',
      'updater',
      'installer',
      'uninstaller',
      'crash',
      'crashhandler',
      'crashreporter',
      'launcher',
      'launch',
      'update',
      'notifier',
      'notification',
      'tray',
      'systray',
      'agent',
      'daemon',
    ];

    // 检查进程名是否包含辅助关键词
    if (auxiliaryKeywords.some(keyword => lowerProcessName.includes(keyword))) {
      return false;
    }

    // 排除系统路径中的进程（除非是已知的应用）
    if (lowerPath.includes('system32') || lowerPath.includes('syswow64')) {
      // 允许一些常见的系统应用
      const allowedSystemApps = ['notepad.exe', 'calc.exe', 'mspaint.exe', 'cmd.exe'];
      if (!allowedSystemApps.some(app => lowerProcessName === app)) {
        return false;
      }
    }

    // 排除一些常见的辅助窗口标题
    const auxiliaryWindowTitles = [
      'update',
      'updater',
      'installer',
      'uninstaller',
      'crash',
      'error',
      'notification',
      'tray',
      'background',
    ];

    if (auxiliaryWindowTitles.some(keyword => lowerTitle.includes(keyword))) {
      return false;
    }

    return true;
  }

  /**
   * 监听进程启动和退出
   * 这是主要的监控方式，可以检测到所有启动的进程，而不仅仅是活动窗口
   * 使用进程组的概念：一个应用可能有多个进程，但只计算一次使用时间
   */
  private startProcessMonitoring() {
    // 首次扫描，初始化已运行的进程列表（避免把已运行的进程当作新启动）
    this.initializeRunningProcesses();
    
    this.processCheckInterval = setInterval(async () => {
      try {
        const processes = await si.processes();
        const currentProcesses = new Map<string, any>(); // processName_pid -> process
        
        // 构建当前进程映射（使用进程名_PID作为key，因为同一进程名可能有多个实例）
        for (const proc of processes.list) {
          const processName = proc.name?.toLowerCase();
          if (!processName || !proc.pid) continue;
          
          const processKey = `${processName}_${proc.pid}`;
          currentProcesses.set(processKey, proc);
        }

        // 检查新启动的进程
        for (const [processKey, proc] of currentProcesses) {
          if (!this.trackedProcesses.has(processKey)) {
            await this.handleProcessStart(processKey, proc);
          }
        }

        // 检查已退出的进程
        for (const [processKey, processInfo] of this.trackedProcesses) {
          if (!currentProcesses.has(processKey)) {
            await this.handleProcessEnd(processKey, processInfo);
          }
        }
      } catch (error) {
        console.error('[AppMonitor] Error in process monitoring:', error);
      }
    }, this.processCheckIntervalMs);
  }

  /**
   * 初始化已运行的进程列表
   * 避免把应用启动时已运行的进程当作新启动的进程
   */
  private async initializeRunningProcesses() {
    try {
      const processes = await si.processes();
      for (const proc of processes.list) {
        const processName = proc.name?.toLowerCase();
        if (!processName || !proc.pid) continue;
        
        const processKey = `${processName}_${proc.pid}`;
        
        // 检查进程是否属于某个应用
        const appId = await this.database.getAppIdByProcessName(processName);
        if (!appId) {
          // 尝试通过进程名查找应用
          const app = await this.database.getAppByProcessName(processName);
          if (app) {
            // 添加到映射表
            await this.database.addAppProcess(app.id, processName, false);
            // 标记为已跟踪（但不创建日志，因为不知道启动时间）
            this.trackedProcesses.set(processKey, { appId: app.id, pid: proc.pid });
            console.log(`[AppMonitor] Initialized tracking for running app: ${app.name} (${processName})`);
          }
        } else {
          // 标记为已跟踪
          this.trackedProcesses.set(processKey, { appId, pid: proc.pid });
        }
      }
    } catch (error) {
      console.error('[AppMonitor] Error initializing running processes:', error);
    }
  }

  /**
   * 处理进程启动
   * 使用进程组的概念：一个应用可能有多个进程，但只计算一次使用时间
   */
  private async handleProcessStart(processKey: string, proc: any) {
    try {
      const processName = proc.name?.toLowerCase();
      if (!processName || !proc.pid) return;
      
      const appPath = proc.path || '';
      
      // 先检查是否是数据库中的应用（如果是，即使被过滤也允许监控）
      let appId: string | null = await this.database.getAppIdByProcessName(processName);
      let app: { id: string; name: string } | null = null;
      if (appId) {
        const foundApp = await this.database.getAppById(appId);
        if (foundApp) {
          app = foundApp;
        }
      }
      if (!app) {
        const foundApp = await this.database.getAppByProcessName(processName);
        if (foundApp) {
          app = foundApp;
          appId = foundApp.id;
        }
      }
      
      // 如果应用在数据库中，允许监控（即使被过滤）
      // 如果不在数据库中，检查是否是主应用
      const isMain = app ? true : this.isMainApplication(processName, '', appPath);
      if (!isMain) {
        console.log(`[AppMonitor] Skipping process (not main app): ${processName} (${appPath})`);
        return; // 跳过辅助进程
      }

      // 如果上面已经找到了应用，这里就不需要再查找了
      // 如果还没找到，继续查找

      // 如果仍然找不到，自动添加应用
      if (!app) {
        const appName = proc.name || processName;
        appId = this.generateAppId(processName, appPath);
        const category = this.autoDetectCategory(processName, appPath, appName);
        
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
        if (app) {
          console.log(`[AppMonitor] Auto-added app from process: ${appName} (${processName})`);
        }
      }

      if (!app || !appId) {
        return;
      }

      // 添加到进程监控表
      await this.database.addProcessMonitor(appId, processName, proc.pid, appPath);
      
      // 标记为已跟踪
      this.trackedProcesses.set(processKey, { appId, pid: proc.pid });

      // 检查该应用是否已经有运行会话
      // 如果没有，创建新的使用日志；如果有，只增加进程计数
      if (!this.appSessions.has(appId)) {
        // 这是该应用的第一个进程，创建使用日志
        const today = new Date().toISOString().split('T')[0];
        const startTime = Date.now();
        const logId = await this.database.saveUsageLog({
          appId: app.id,
          startTime,
          date: today,
          cpuUsage: proc.cpu || 0,
          memoryUsage: proc.mem || 0,
        });

        this.appSessions.set(appId, { logId, startTime, processCount: 1 });
        console.log(`[AppMonitor] App session started: ${app.name} (${processName}), PID: ${proc.pid}, logId: ${logId}, startTime: ${new Date(startTime).toLocaleTimeString()}`);
        
        // 发送应用启动邮件通知（避免重复发送，5分钟内最多发送一次）
        if (this.emailService && app) {
          const lastSent = this.lastAppLaunchNotification.get(appId) || 0;
          const now = Date.now();
          // 5分钟内最多发送一次通知
          if (now - lastSent > 300000) {
            this.emailService.sendAppLaunchNotification(app.name, appId).catch(err => {
              console.error('[AppMonitor] Failed to send app launch notification:', err);
            });
            this.lastAppLaunchNotification.set(appId, now);
          }
        }
      } else {
        // 该应用已经有运行会话，只增加进程计数
        const session = this.appSessions.get(appId)!;
        session.processCount++;
        if (app) {
          console.log(`[AppMonitor] App process added: ${app.name} (${processName}), PID: ${proc.pid}, total processes: ${session.processCount}`);
        }
      }
    } catch (error) {
      console.error(`[AppMonitor] Error handling process start for ${processKey}:`, error);
    }
  }

  /**
   * 处理进程退出
   * 只有当应用的所有进程都退出时，才结束使用日志
   */
  private async handleProcessEnd(processKey: string, processInfo: { appId: string; pid: number }) {
    try {
      const { appId, pid } = processInfo;
      
      // 从进程监控表删除
      // processKey 格式是 processName_pid，需要提取 processName
      const parts = processKey.split('_');
      const processName = parts.slice(0, -1).join('_'); // 除了最后一个（PID）之外的所有部分
      await this.database.removeProcessMonitor(processName, pid);
      
      // 从跟踪列表删除
      this.trackedProcesses.delete(processKey);
      
      // 检查该应用是否还有其他运行的进程
      const runningCount = await this.database.getAppRunningProcessCount(appId);
      
      if (runningCount === 0) {
        // 该应用的所有进程都已退出，结束使用日志
        const session = this.appSessions.get(appId);
        if (session) {
          const endTime = Date.now();
          const duration = Math.floor((endTime - session.startTime) / 1000); // 秒
          
          // 确保duration至少为1秒（避免0秒记录）
          const finalDuration = Math.max(1, duration);
          
          // 尝试更新使用日志，如果失败则记录但不影响流程
          const updateSuccess = await this.database.updateUsageLog(session.logId, endTime, finalDuration);
          if (!updateSuccess) {
            console.warn(`[AppMonitor] Failed to update usage log for app ${appId}, but continuing...`);
          }
          
          this.appSessions.delete(appId);
          
          try {
            const app = await this.database.getAppById(appId);
            console.log(`[AppMonitor] App session ended: ${app?.name || appId}, duration: ${finalDuration}s (start: ${new Date(session.startTime).toLocaleTimeString()}, end: ${new Date(endTime).toLocaleTimeString()})`);
          } catch (err) {
            console.log(`[AppMonitor] App session ended: ${appId}, duration: ${finalDuration}s`);
          }
        }
      } else {
        // 该应用还有其他进程在运行，只减少进程计数
        const session = this.appSessions.get(appId);
        if (session) {
          session.processCount--;
          console.log(`[AppMonitor] App process removed: ${appId}, remaining processes: ${session.processCount}`);
        }
      }
    } catch (error) {
      console.error(`[AppMonitor] Error handling process end for ${processKey}:`, error);
    }
  }

  stop() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    if (this.processCheckInterval) {
      clearInterval(this.processCheckInterval);
      this.processCheckInterval = null;
    }
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
      this.retryTimeout = null;
    }
    this.endCurrentLog();
    
    // 结束所有正在进行的应用会话
    for (const [, session] of this.appSessions) {
      const endTime = Date.now();
      const duration = Math.floor((endTime - session.startTime) / 1000);
      this.database.updateUsageLog(session.logId, endTime, duration);
    }
    
    this.appSessions.clear();
    this.trackedProcesses.clear();
  }

  setMonitoringInterval(ms: number) {
    this.monitoringIntervalMs = ms;
    if (this.monitoringInterval) {
      this.stop();
      this.startMonitoring();
    }
  }
}


