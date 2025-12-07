import { exec } from 'child_process';
import { Database, RestrictionRule } from './database';
import { AppMonitor } from './appMonitor';
import { EmailService } from './emailService';

export class AppLocker {
  private database: Database;
  private appMonitor: AppMonitor;
  private emailService: EmailService | null;
  private checkInterval: NodeJS.Timeout | null = null;
  private currentSessionStart: { [appId: string]: number } = {}; // 跟踪每个应用的当前会话开始时间
  private lockedApps: Set<string> = new Set(); // 已锁定并显示锁屏的应用
  private lastNotificationSent: { [key: string]: number } = {}; // 跟踪上次发送通知的时间，避免重复发送

  constructor(database: Database, appMonitor: AppMonitor, emailService?: EmailService | null) {
    this.database = database;
    this.appMonitor = appMonitor;
    this.emailService = emailService || null;
    this.startChecking();
  }

  private startChecking() {
    // 每2秒检查一次限制规则（提高响应速度）
    this.checkInterval = setInterval(async () => {
      await this.checkRestrictions();
      // 如果应用已被锁定，持续终止进程
      await this.enforceLockedApps();
    }, 2000);
  }

  /**
   * 强制执行已锁定应用的锁定（持续终止进程）
   */
  private async enforceLockedApps() {
    if (this.lockedApps.size === 0) {
      return;
    }

    // 对每个已锁定的应用，检查是否有进程在运行，如果有则终止
    for (const appId of this.lockedApps) {
      const runningCount = await this.database.getAppRunningProcessCount(appId);
      if (runningCount > 0) {
        // 有进程在运行，终止它们
        await this.lockApp(appId);
        console.log(`[AppLocker] Enforcing lock on app ${appId}, terminated ${runningCount} process(es)`);
      }
    }
  }

  private async checkRestrictions() {
    // 只获取启用的规则
    const allRules = await this.database.getRestrictionRules();
    const rules = allRules.filter(rule => rule.isEnabled === 1);
    
    if (rules.length === 0) {
      return; // 没有启用的规则
    }
    
    // 获取当前活动的应用（通过活动窗口）
    const activeApp = await this.appMonitor.getActiveApp();
    
    // 获取所有正在运行的应用（通过进程监控表）
    const runningApps = await this.getRunningApps();
    
    // 合并活动应用和运行中的应用，去重
    const appsToCheck = new Set<string>();
    if (activeApp) {
      appsToCheck.add(activeApp.id);
    }
    runningApps.forEach((appId: string) => appsToCheck.add(appId));
    
    console.log(`[AppLocker] Checking restrictions for ${appsToCheck.size} app(s)`);

    // 对每个运行中的应用进行检查
    for (const appId of appsToCheck) {
      const app = await this.database.getAppById(appId);
      if (!app) {
        continue;
      }

      // 检查应用是否在白名单
      if (app.isWhitelist === 1) {
        // 白名单应用不受限制，清除会话跟踪
        delete this.currentSessionStart[appId];
        continue;
      }

      // 检查应用是否在黑名单
      if (app.isBlacklist === 1) {
        await this.lockApp(appId);
        continue;
      }

      // 跟踪当前会话开始时间（如果是活动应用）
      if (activeApp && activeApp.id === appId) {
        if (!this.currentSessionStart[appId]) {
          this.currentSessionStart[appId] = Date.now();
        }
      }

      // 检查限制规则
      for (const rule of rules) {
        if (!rule.isEnabled) {
          continue;
        }

        let shouldLock = false;

        // 检查应用级别的规则
        if (rule.ruleType === 'app' && rule.appId === appId) {
          console.log(`[AppLocker] Checking app rule for ${app.name} (${appId})`);
          shouldLock = await this.checkAppRule(rule, appId);
          if (shouldLock) {
            console.log(`[AppLocker] App rule triggered for ${app.name} (${appId})`);
          }
        }

        // 检查分类级别的规则
        if (rule.ruleType === 'category' && rule.category === app.category) {
          console.log(`[AppLocker] Checking category rule for ${app.category} (app: ${app.name})`);
          shouldLock = await this.checkCategoryRule(rule, app.category, appId);
          if (shouldLock) {
            console.log(`[AppLocker] Category rule triggered for ${app.category} (app: ${app.name})`);
          }
        }

        if (shouldLock) {
          // 确定锁定原因（根据规则类型）
          let lockReason = 'unknown';
          let limitType: 'duration' | 'count' | 'time' = 'duration';
          let currentValue = 0;
          let limitValue = 0;

          if (rule.maxSingleDuration) {
            const sessionStart = this.currentSessionStart[appId];
            if (sessionStart) {
              const currentSessionDuration = Math.floor((Date.now() - sessionStart) / 1000);
              if (currentSessionDuration >= rule.maxSingleDuration) {
                lockReason = 'single_duration';
                limitType = 'duration';
                currentValue = currentSessionDuration;
                limitValue = rule.maxSingleDuration;
              }
            }
          }
          if (lockReason === 'unknown' && rule.maxDailyCount) {
            const stats = await this.database.getAppRestrictionStats(appId, rule);
            if (stats.usageCount >= rule.maxDailyCount) {
              lockReason = 'daily_count';
              limitType = 'count';
              currentValue = stats.usageCount;
              limitValue = rule.maxDailyCount;
            }
          }
          if (lockReason === 'unknown' && rule.maxDailyDuration) {
            const stats = await this.database.getAppRestrictionStats(appId, rule);
            if (stats.totalDuration >= rule.maxDailyDuration) {
              lockReason = 'daily_duration';
              limitType = 'duration';
              currentValue = stats.totalDuration;
              limitValue = rule.maxDailyDuration;
            }
          }
          if (lockReason === 'unknown' && rule.allowedTimeStart && rule.allowedTimeEnd) {
            const now = new Date();
            const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
            if (currentTime < rule.allowedTimeStart || currentTime > rule.allowedTimeEnd) {
              lockReason = 'time_range';
              limitType = 'time';
            }
          }
          
          // 根据锁定原因决定解锁模式
          // 单次时长限制：可以使用自动解锁
          // 总次数限制：只能管理员解锁
          let effectiveUnlockMode: 'auto' | 'admin' = 'auto';
          if (lockReason === 'daily_count') {
            // 总次数限制，只能管理员解锁
            effectiveUnlockMode = 'admin';
          }
          
          console.log(`[AppLocker] Locking app ${app.name} (${appId}), reason: ${lockReason}, mode: ${effectiveUnlockMode}`);
          
          // 发送邮件通知（避免重复发送，每小时最多发送一次）
          if (this.emailService && lockReason !== 'unknown') {
            const notificationKey = `${appId}_${lockReason}`;
            const lastSent = this.lastNotificationSent[notificationKey] || 0;
            const now = Date.now();
            // 每小时最多发送一次通知
            if (now - lastSent > 3600000) {
              this.emailService.sendLimitReachedNotification(
                app.name,
                appId,
                limitType,
                currentValue,
                limitValue
              ).catch(err => {
                console.error('Failed to send limit reached notification:', err);
              });
              this.lastNotificationSent[notificationKey] = now;
            }
          }
          
          // 所有限制类型都显示锁屏窗口
          if (!this.lockedApps.has(appId)) {
            // 显示锁屏窗口，传递锁定原因和有效的解锁模式
            await this.showLockScreen(appId, app.name, lockReason, effectiveUnlockMode);
          }
          
          // 无论是否已显示锁屏，都持续终止进程（防止绕过锁屏）
          await this.lockApp(appId);
          
          // 清除会话跟踪
          delete this.currentSessionStart[appId];
          break; // 找到一个触发锁定的规则就退出
        }
      }
    }
  }

  /**
   * 获取所有正在运行的应用ID（从进程监控表）
   */
  private async getRunningApps(): Promise<string[]> {
    try {
      // 通过数据库方法获取运行中的应用
      // 遍历所有应用，检查是否有运行中的进程
      const allApps = await this.database.getApps();
      const runningAppIds: string[] = [];
      
      for (const app of allApps) {
        const runningCount = await this.database.getAppRunningProcessCount(app.id);
        if (runningCount > 0) {
          runningAppIds.push(app.id);
        }
      }
      
      return runningAppIds;
    } catch (error) {
      console.error('[AppLocker] Error getting running apps:', error);
      return [];
    }
  }

  private async checkAppRule(rule: RestrictionRule, appId: string): Promise<boolean> {
    const todayUsage = await this.database.getTodayUsage(appId);

    // 检查单次最大时长限制（优先检查，因为这是实时限制）
    if (rule.maxSingleDuration) {
      const sessionStart = this.currentSessionStart[appId];
      if (sessionStart) {
        const currentSessionDuration = Math.floor((Date.now() - sessionStart) / 1000); // 秒
        if (currentSessionDuration >= rule.maxSingleDuration) {
          console.log(`App ${appId} exceeded single session duration: ${currentSessionDuration}s >= ${rule.maxSingleDuration}s`);
          return true;
        }
      }
    }

    // 检查每日使用时长限制
    if (rule.maxDailyDuration) {
      const totalDuration = todayUsage[0]?.totalDuration || 0;
      if (totalDuration >= rule.maxDailyDuration) {
        console.log(`App ${appId} exceeded daily duration: ${totalDuration}s >= ${rule.maxDailyDuration}s`);
        return true;
      }
    }

    // 检查时间段限制
    if (rule.allowedTimeStart && rule.allowedTimeEnd) {
      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      if (currentTime < rule.allowedTimeStart || currentTime > rule.allowedTimeEnd) {
        console.log(`App ${appId} outside allowed time: ${currentTime} not in [${rule.allowedTimeStart}, ${rule.allowedTimeEnd}]`);
        return true;
      }
    }

    // 检查每日使用次数限制
    if (rule.maxDailyCount) {
      // 使用 getAppRestrictionStats 获取准确的统计
      const stats = await this.database.getAppRestrictionStats(appId, rule);
      if (stats.usageCount >= rule.maxDailyCount) {
        console.log(`[AppLocker] App ${appId} exceeded daily count: ${stats.usageCount} >= ${rule.maxDailyCount}`);
        return true;
      }
    }

    return false;
  }

  private async checkCategoryRule(rule: RestrictionRule, category: string, currentAppId: string): Promise<boolean> {
    const allApps = await this.database.getApps();
    const apps = allApps.filter((app) => app.category === category);
    const appIds = apps.map((app) => app.id);

    // 检查单次最大时长限制（只检查当前应用）
    if (rule.maxSingleDuration && appIds.includes(currentAppId)) {
      const sessionStart = this.currentSessionStart[currentAppId];
      if (sessionStart) {
        const currentSessionDuration = Math.floor((Date.now() - sessionStart) / 1000); // 秒
        if (currentSessionDuration >= rule.maxSingleDuration) {
          console.log(`Category ${category} app ${currentAppId} exceeded single session duration: ${currentSessionDuration}s >= ${rule.maxSingleDuration}s`);
          return true;
        }
      }
    }

    // 检查分类每日使用时长限制
    if (rule.maxDailyDuration) {
      let totalDuration = 0;
      for (const appId of appIds) {
        const usage = await this.database.getTodayUsage(appId);
        totalDuration += usage[0]?.totalDuration || 0;
      }
      if (totalDuration >= rule.maxDailyDuration) {
        console.log(`Category ${category} exceeded daily duration: ${totalDuration}s >= ${rule.maxDailyDuration}s`);
        return true;
      }
    }

    // 检查时间段限制
    if (rule.allowedTimeStart && rule.allowedTimeEnd) {
      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      if (currentTime < rule.allowedTimeStart || currentTime > rule.allowedTimeEnd) {
        console.log(`Category ${category} outside allowed time: ${currentTime} not in [${rule.allowedTimeStart}, ${rule.allowedTimeEnd}]`);
        return true;
      }
    }

    // 检查分类每日使用次数限制
    if (rule.maxDailyCount) {
      const today = new Date().toISOString().split('T')[0];
      const stats = await this.database.getUsageStats(today, today);
      const categoryStats = stats.filter((log) => appIds.includes(log.appId) && log.duration && log.duration > 0);
      const count = categoryStats.length;
      if (count >= rule.maxDailyCount) {
        console.log(`Category ${category} exceeded daily count: ${count} >= ${rule.maxDailyCount}`);
        return true;
      }
    }

    return false;
  }

  /**
   * 显示锁屏窗口
   */
  private async showLockScreen(appId: string, appName: string, lockReason: string = 'unknown', effectiveUnlockMode?: 'auto' | 'admin'): Promise<void> {
    if (this.lockedApps.has(appId)) {
      return; // 已经显示锁屏
    }

    this.lockedApps.add(appId);

    // 获取设置（解锁模式）- 从主窗口的 localStorage 读取
    let unlockMode: 'auto' | 'admin' = effectiveUnlockMode || 'auto';
    let autoUnlockMinutes = 5;
    
    // 如果指定了有效的解锁模式，使用它；否则从设置读取
    if (!effectiveUnlockMode) {
      try {
        const mainWindow = (global as any).mainWindow;
        if (mainWindow && !mainWindow.isDestroyed()) {
          // 通过 IPC 获取设置
          const settings = await mainWindow.webContents.executeJavaScript(`
            (function() {
              try {
                const data = JSON.parse(localStorage.getItem('systemlisten-settings') || '{}');
                return data.state || data;
              } catch(e) {
                return {};
              }
            })()
          `);
          if (settings) {
            unlockMode = settings.unlockMode || 'auto';
            autoUnlockMinutes = settings.autoUnlockMinutes || 5;
          }
        }
      } catch (error) {
        console.error('Error reading unlock settings:', error);
      }
    }

    // 通知主窗口显示锁屏
    const mainWindow = (global as any).mainWindow;
    
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('show-lock-screen', {
        appId,
        appName,
        unlockMode,
        autoUnlockMinutes,
        lockReason: lockReason || 'unknown',
      });
    }

    console.log(`Lock screen shown for app: ${appName} (${appId})`);
  }

  /**
   * 解锁应用
   */
  async unlockApp(appId: string): Promise<boolean> {
    this.lockedApps.delete(appId);
    
    // 通知主窗口关闭锁屏
    const mainWindow = (global as any).mainWindow;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('hide-lock-screen', { appId });
    }

    console.log(`App unlocked: ${appId}`);
    return true;
  }

  async lockApp(appId: string): Promise<boolean> {
    try {
      const app = await this.database.getAppById(appId);
      if (!app) {
        return false;
      }

      // 获取该应用的所有进程名（可能一个应用有多个进程）
      const processNames = await this.database.getAppProcesses(appId);
      const processNameList = processNames.length > 0 ? processNames : [app.processName];
      
      const platform = process.platform;
      let successCount = 0;

      // 终止所有相关进程
      const killPromises = processNameList.map((processName: string) => {
        return new Promise<boolean>((resolve) => {
          let command: string;

          if (platform === 'win32') {
            // Windows: 使用 taskkill
            command = `taskkill /F /IM "${processName}"`;
          } else if (platform === 'darwin') {
            // macOS: 使用 killall
            command = `killall "${processName}"`;
          } else {
            // Linux: 使用 pkill
            command = `pkill -f "${processName}"`;
          }

          exec(command, (error) => {
            if (error) {
              // 进程可能已经不存在，不算错误
              const errorMsg = error.message || String(error);
              if (!errorMsg.includes('not found') && !errorMsg.includes('not running')) {
                console.warn(`Failed to kill process ${processName} for app ${appId}:`, errorMsg);
              }
              resolve(false);
            } else {
              console.log(`Successfully killed process ${processName} for app ${appId}`);
              resolve(true);
            }
          });
        });
      });

      const results = await Promise.all(killPromises);
      successCount = results.filter((r: boolean) => r).length;

      if (successCount > 0) {
        console.log(`Successfully locked app ${appId}, killed ${successCount} process(es)`);
        return true;
      } else {
        // 即使没有成功终止进程，也返回 true（可能进程已经不存在）
        return true;
      }
    } catch (error) {
      console.error('Error locking app:', error);
      return false;
    }
  }

  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }
}

