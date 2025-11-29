import { exec } from 'child_process';
import { Database, RestrictionRule } from './database';
import { AppMonitor } from './appMonitor';

export class AppLocker {
  private database: Database;
  private appMonitor: AppMonitor;
  private checkInterval: NodeJS.Timeout | null = null;

  constructor(database: Database, appMonitor: AppMonitor) {
    this.database = database;
    this.appMonitor = appMonitor;
    this.startChecking();
  }

  private startChecking() {
    // 每5秒检查一次限制规则
    this.checkInterval = setInterval(async () => {
      await this.checkRestrictions();
    }, 5000);
  }

  private async checkRestrictions() {
    const rules = await this.database.getRestrictionRules();
    const activeApp = await this.appMonitor.getActiveApp();

    if (!activeApp) {
      return;
    }

    // 检查应用是否在白名单
    const app = await this.database.getAppById(activeApp.id);
    if (app && app.isWhitelist === 1) {
      return; // 白名单应用不受限制
    }

    // 检查应用是否在黑名单
    if (app && app.isBlacklist === 1) {
      await this.lockApp(activeApp.id);
      return;
    }

    // 检查限制规则
    for (const rule of rules) {
      if (!rule.isEnabled) {
        continue;
      }

      let shouldLock = false;

      // 检查应用级别的规则
      if (rule.ruleType === 'app' && rule.appId === activeApp.id) {
        shouldLock = await this.checkAppRule(rule, activeApp.id);
      }

      // 检查分类级别的规则
      if (rule.ruleType === 'category' && app && rule.category === app.category) {
        shouldLock = await this.checkCategoryRule(rule, app.category);
      }

      if (shouldLock) {
        await this.lockApp(activeApp.id);
        break;
      }
    }
  }

  private async checkAppRule(rule: RestrictionRule, appId: string): Promise<boolean> {
    const today = new Date().toISOString().split('T')[0];
    const todayUsage = await this.database.getTodayUsage(appId);

    // 检查每日使用时长限制
    if (rule.maxDailyDuration) {
      const totalDuration = todayUsage[0]?.totalDuration || 0;
      if (totalDuration >= rule.maxDailyDuration) {
        return true;
      }
    }

    // 检查时间段限制
    if (rule.allowedTimeStart && rule.allowedTimeEnd) {
      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      if (currentTime < rule.allowedTimeStart || currentTime > rule.allowedTimeEnd) {
        return true;
      }
    }

    // 检查每日使用次数限制
    if (rule.maxDailyCount) {
      const stats = await this.database.getUsageStats(today, today);
      const count = stats.filter((log) => log.appId === appId).length;
      if (count >= rule.maxDailyCount) {
        return true;
      }
    }

    return false;
  }

  private async checkCategoryRule(rule: RestrictionRule, category: string): Promise<boolean> {
    const allApps = await this.database.getApps();
    const apps = allApps.filter((app) => app.category === category);
    const appIds = apps.map((app) => app.id);

    // 检查分类每日使用时长限制
    if (rule.maxDailyDuration) {
      let totalDuration = 0;
      for (const appId of appIds) {
        const usage = await this.database.getTodayUsage(appId);
        totalDuration += usage[0]?.totalDuration || 0;
      }
      if (totalDuration >= rule.maxDailyDuration) {
        return true;
      }
    }

    // 检查时间段限制
    if (rule.allowedTimeStart && rule.allowedTimeEnd) {
      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      if (currentTime < rule.allowedTimeStart || currentTime > rule.allowedTimeEnd) {
        return true;
      }
    }

    return false;
  }

  async lockApp(appId: string): Promise<boolean> {
    try {
      const app = await this.database.getAppById(appId);
      if (!app) {
        return false;
      }

      const processName = app.processName;
      const platform = process.platform;

      return new Promise((resolve) => {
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
            console.error(`Failed to lock app ${appId}:`, error);
            resolve(false);
          } else {
            console.log(`Successfully locked app ${appId}`);
            resolve(true);
          }
        });
      });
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

