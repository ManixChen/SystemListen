import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import path from 'path';
import { app } from 'electron';
import { existsSync, readFileSync, writeFileSync } from 'fs';

export interface App {
  id: string;
  name: string;
  processName: string;
  path: string;
  category: string;
  subCategory?: string;
  iconPath?: string;
  isSystemApp: number;
  isWhitelist: number;
  isBlacklist: number;
  createdAt: number;
  updatedAt: number;
}

export interface UsageLog {
  id: number;
  appId: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  cpuUsage?: number;
  memoryUsage?: number;
  date: string;
}

export interface RestrictionRule {
  id?: number;
  appId?: string;
  category?: string;
  ruleType: 'app' | 'category';
  maxDailyDuration?: number;
  maxSingleDuration?: number;
  maxDailyCount?: number;
  allowedTimeStart?: string;
  allowedTimeEnd?: string;
  breakDuration?: number;
  breakInterval?: number;
  isEnabled: number;
  createdAt?: number;
  updatedAt?: number;
}

export class Database {
  private db: SqlJsDatabase | null = null;
  private dbPath: string;
  private sqlJs: any = null;
  private initPromise: Promise<void>;

  constructor() {
    this.dbPath = path.join(app.getPath('userData'), 'systemlisten.db');
    this.initPromise = this.init();
  }

  private async init(): Promise<void> {
    try {
      console.log('Initializing sql.js...');
      const isPackaged = app.isPackaged;
      console.log('isPackaged:', isPackaged);
      console.log('resourcesPath:', process.resourcesPath);
      console.log('__dirname:', __dirname);
      
      // 初始化 sql.js - 尝试多个路径
      let sqlJs: any = null;
      const possiblePaths = isPackaged
        ? [
            path.join(process.resourcesPath || '', 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist'),
            path.join(process.resourcesPath || '', 'app', 'node_modules', 'sql.js', 'dist'),
          ]
        : [
            path.join(__dirname, '../../node_modules/sql.js/dist'),
            path.join(process.cwd(), 'node_modules/sql.js/dist'),
          ];

      for (const sqlJsPath of possiblePaths) {
        try {
          console.log('Trying sql.js path:', sqlJsPath);
          if (existsSync(sqlJsPath)) {
            console.log('Found sql.js at:', sqlJsPath);
            sqlJs = await initSqlJs({
              locateFile: (file: string) => {
                const fullPath = path.join(sqlJsPath, file);
                console.log('Loading sql.js file:', fullPath);
                return fullPath;
              },
            });
            break;
          }
        } catch (err) {
          console.error('Failed to load sql.js from:', sqlJsPath, err);
          continue;
        }
      }

      if (!sqlJs) {
        // 如果所有路径都失败，尝试不指定路径（让 sql.js 自己找）
        console.log('Trying default sql.js initialization...');
        try {
          sqlJs = await initSqlJs();
        } catch (defaultError) {
          console.error('Default sql.js initialization also failed:', defaultError);
          throw new Error(`Failed to initialize sql.js: ${defaultError}`);
        }
      }

      this.sqlJs = sqlJs;
      console.log('sql.js initialized successfully');

      // 确保数据库目录存在
      const dbDir = path.dirname(this.dbPath);
      if (!existsSync(dbDir)) {
        const { mkdirSync } = require('fs');
        mkdirSync(dbDir, { recursive: true });
      }

      // 加载或创建数据库
      if (existsSync(this.dbPath)) {
        console.log('Loading existing database from:', this.dbPath);
        const buffer = readFileSync(this.dbPath);
        this.db = new this.sqlJs.Database(buffer);
        console.log('Database loaded successfully');
        // 确保所有表都存在（包括新添加的表）
        this.initTables();
        this.save();
      } else {
        console.log('Creating new database at:', this.dbPath);
        this.db = new this.sqlJs.Database();
        this.initTables();
        this.save();
        console.log('Database created successfully');
      }
    } catch (error) {
      console.error('Failed to initialize database:', error);
      console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
      throw error; // 重新抛出错误，让调用者知道初始化失败
    }
  }

  private async ensureInitialized() {
    try {
      await this.initPromise;
    } catch (error) {
      console.error('Database initialization failed in ensureInitialized:', error);
      throw new Error('Database initialization failed');
    }
    if (!this.db) {
      throw new Error('Database not initialized');
    }
  }

  private save() {
    if (this.db) {
      try {
        const data = this.db.export();
        const buffer = Buffer.from(data);
        writeFileSync(this.dbPath, buffer);
      } catch (error) {
        console.error('Failed to save database:', error);
      }
    }
  }

  private initTables() {
    if (!this.db) return;

    // 应用表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS apps (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        process_name TEXT NOT NULL,
        path TEXT,
        category TEXT DEFAULT 'Other',
        sub_category TEXT,
        icon_path TEXT,
        is_system_app INTEGER DEFAULT 0,
        is_whitelist INTEGER DEFAULT 0,
        is_blacklist INTEGER DEFAULT 0,
        created_at INTEGER,
        updated_at INTEGER
      );
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_apps_process_name ON apps(process_name);
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_apps_category ON apps(category);
    `);

    // 使用记录表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS usage_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        app_id TEXT NOT NULL,
        start_time INTEGER NOT NULL,
        end_time INTEGER,
        duration INTEGER,
        cpu_usage REAL,
        memory_usage INTEGER,
        date TEXT
      );
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_usage_logs_app_id ON usage_logs(app_id);
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_usage_logs_date ON usage_logs(date);
    `);

    // 限制规则表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS restriction_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        app_id TEXT,
        category TEXT,
        rule_type TEXT NOT NULL,
        max_daily_duration INTEGER,
        max_single_duration INTEGER,
        max_daily_count INTEGER,
        allowed_time_start TEXT,
        allowed_time_end TEXT,
        break_duration INTEGER,
        break_interval INTEGER,
        is_enabled INTEGER DEFAULT 1,
        created_at INTEGER,
        updated_at INTEGER
      );
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_restriction_rules_app_id ON restriction_rules(app_id);
    `);

    // 应用-进程映射表（一个应用可以有多个进程名）
    this.db.run(`
      CREATE TABLE IF NOT EXISTS app_processes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        app_id TEXT NOT NULL,
        process_name TEXT NOT NULL,
        is_primary INTEGER DEFAULT 0,
        created_at INTEGER,
        FOREIGN KEY (app_id) REFERENCES apps(id) ON DELETE CASCADE,
        UNIQUE(app_id, process_name)
      );
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_app_processes_app_id ON app_processes(app_id);
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_app_processes_process_name ON app_processes(process_name);
    `);

    // 进程监控表（跟踪当前运行的进程）
    this.db.run(`
      CREATE TABLE IF NOT EXISTS process_monitor (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        app_id TEXT NOT NULL,
        process_name TEXT NOT NULL,
        pid INTEGER,
        start_time INTEGER NOT NULL,
        path TEXT,
        FOREIGN KEY (app_id) REFERENCES apps(id) ON DELETE CASCADE
      );
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_process_monitor_app_id ON process_monitor(app_id);
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_process_monitor_process_name ON process_monitor(process_name);
    `);

    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_restriction_rules_category ON restriction_rules(category);
    `);

    this.save();
  }

  // 应用相关方法
  async getApps(): Promise<App[]> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare('SELECT * FROM apps ORDER BY name');
    const results: App[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as any;
      results.push({
        id: row.id,
        name: row.name,
        processName: row.process_name,
        path: row.path || '',
        category: row.category || 'Other',
        subCategory: row.sub_category || undefined,
        iconPath: row.icon_path || undefined,
        isSystemApp: row.is_system_app || 0,
        isWhitelist: row.is_whitelist || 0,
        isBlacklist: row.is_blacklist || 0,
        createdAt: row.created_at || 0,
        updatedAt: row.updated_at || 0,
      });
    }
    stmt.free();
    return results;
  }

  async getAppById(id: string): Promise<App | null> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare('SELECT * FROM apps WHERE id = ?');
    stmt.bind([id]);
    if (stmt.step()) {
      const row = stmt.getAsObject() as any;
      stmt.free();
      return {
        id: row.id,
        name: row.name,
        processName: row.process_name,
        path: row.path || '',
        category: row.category || 'Other',
        subCategory: row.sub_category || undefined,
        iconPath: row.icon_path || undefined,
        isSystemApp: row.is_system_app || 0,
        isWhitelist: row.is_whitelist || 0,
        isBlacklist: row.is_blacklist || 0,
        createdAt: row.created_at || 0,
        updatedAt: row.updated_at || 0,
      };
    }
    stmt.free();
    return null;
  }

  async getAppByProcessName(processName: string): Promise<App | null> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare('SELECT * FROM apps WHERE process_name = ?');
    stmt.bind([processName]);
    if (stmt.step()) {
      const row = stmt.getAsObject() as any;
      stmt.free();
      return {
        id: row.id,
        name: row.name,
        processName: row.process_name,
        path: row.path || '',
        category: row.category || 'Other',
        subCategory: row.sub_category || undefined,
        iconPath: row.icon_path || undefined,
        isSystemApp: row.is_system_app || 0,
        isWhitelist: row.is_whitelist || 0,
        isBlacklist: row.is_blacklist || 0,
        createdAt: row.created_at || 0,
        updatedAt: row.updated_at || 0,
      };
    }
    stmt.free();
    return null;
  }

  /**
   * 添加应用到进程映射
   */
  async addAppProcess(appId: string, processName: string, isPrimary: boolean = false): Promise<boolean> {
    await this.ensureInitialized();
    try {
      const stmt = this.db!.prepare(`
        INSERT OR IGNORE INTO app_processes (app_id, process_name, is_primary, created_at)
        VALUES (?, ?, ?, ?)
      `);
      stmt.run([appId, processName.toLowerCase(), isPrimary ? 1 : 0, Date.now()]);
      stmt.free();
      this.save();
      return true;
    } catch (error) {
      console.error('Error adding app process:', error);
      return false;
    }
  }

  /**
   * 获取应用的所有进程名
   */
  async getAppProcesses(appId: string): Promise<string[]> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare('SELECT process_name FROM app_processes WHERE app_id = ?');
    stmt.bind([appId]);
    const processes: string[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as any;
      processes.push(row.process_name);
    }
    stmt.free();
    return processes;
  }

  /**
   * 根据进程名查找应用ID
   */
  async getAppIdByProcessName(processName: string): Promise<string | null> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare(`
      SELECT app_id FROM app_processes 
      WHERE process_name = ? 
      ORDER BY is_primary DESC 
      LIMIT 1
    `);
    stmt.bind([processName.toLowerCase()]);
    if (stmt.step()) {
      const row = stmt.getAsObject() as any;
      stmt.free();
      return row.app_id;
    }
    stmt.free();
    return null;
  }

  /**
   * 添加进程监控记录
   */
  async addProcessMonitor(appId: string, processName: string, pid: number, path: string): Promise<number> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare(`
      INSERT INTO process_monitor (app_id, process_name, pid, start_time, path)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run([appId, processName.toLowerCase(), pid, Date.now(), path]);
    const lastId = this.db!.exec('SELECT last_insert_rowid() as id')[0]?.values[0]?.[0] as number || 0;
    stmt.free();
    this.save();
    return lastId;
  }

  /**
   * 删除进程监控记录
   */
  async removeProcessMonitor(processName: string, pid: number): Promise<boolean> {
    await this.ensureInitialized();
    try {
      const stmt = this.db!.prepare(`
        DELETE FROM process_monitor 
        WHERE process_name = ? AND pid = ?
      `);
      stmt.run([processName.toLowerCase(), pid]);
      stmt.free();
      this.save();
      return true;
    } catch (error) {
      console.error('Error removing process monitor:', error);
      return false;
    }
  }

  /**
   * 获取应用当前运行的进程数
   */
  async getAppRunningProcessCount(appId: string): Promise<number> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare(`
      SELECT COUNT(*) as count FROM process_monitor WHERE app_id = ?
    `);
    stmt.bind([appId]);
    let count = 0;
    if (stmt.step()) {
      const row = stmt.getAsObject() as any;
      count = row.count || 0;
    }
    stmt.free();
    return count;
  }

  /**
   * 清理所有进程监控记录（应用启动时调用）
   */
  async clearProcessMonitor(): Promise<void> {
    try {
      await this.ensureInitialized();
      if (!this.db) {
        console.warn('Database not initialized, skipping clearProcessMonitor');
        return;
      }
      this.db.run('DELETE FROM process_monitor');
      this.save();
    } catch (error) {
      console.error('Error clearing process monitor:', error);
      // 不抛出错误，允许继续执行
    }
  }

  async saveApp(app: Omit<App, 'createdAt' | 'updatedAt'>): Promise<boolean> {
    try {
      await this.ensureInitialized();
      const now = Date.now();
      
      // 检查是否已存在
      const existing = await this.getAppById(app.id);
      const createdAt = existing ? existing.createdAt : now;

      const stmt = this.db!.prepare(`
        INSERT OR REPLACE INTO apps 
        (id, name, process_name, path, category, sub_category, icon_path, 
         is_system_app, is_whitelist, is_blacklist, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run([
        app.id,
        app.name,
        app.processName,
        app.path,
        app.category,
        app.subCategory || null,
        app.iconPath || null,
        app.isSystemApp,
        app.isWhitelist,
        app.isBlacklist,
        createdAt,
        now,
      ]);
      stmt.free();
      this.save();
      return true;
    } catch (error) {
      console.error('Error saving app:', error);
      return false;
    }
  }

  async updateAppCategory(appId: string, category: string, subCategory?: string): Promise<boolean> {
    try {
      await this.ensureInitialized();
      const stmt = this.db!.prepare(
        'UPDATE apps SET category = ?, sub_category = ?, updated_at = ? WHERE id = ?'
      );
      stmt.run([category, subCategory || null, Date.now(), appId]);
      stmt.free();
      this.save();
      return true;
    } catch (error) {
      console.error('Error updating app category:', error);
      return false;
    }
  }

  async batchUpdateAppCategory(appIds: string[], category: string, subCategory?: string): Promise<boolean> {
    try {
      await this.ensureInitialized();
      const stmt = this.db!.prepare(
        'UPDATE apps SET category = ?, sub_category = ?, updated_at = ? WHERE id = ?'
      );
      const now = Date.now();
      for (const appId of appIds) {
        stmt.run([category, subCategory || null, now, appId]);
      }
      stmt.free();
      this.save();
      return true;
    } catch (error) {
      console.error('Error batch updating app category:', error);
      return false;
    }
  }

  async getCategories(): Promise<Array<{ category: string; count: number }>> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare(`
      SELECT category, COUNT(*) as count 
      FROM apps 
      GROUP BY category 
      ORDER BY count DESC
    `);
    const results: Array<{ category: string; count: number }> = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as any;
      results.push({
        category: row.category,
        count: row.count,
      });
    }
    stmt.free();
    return results;
  }

  // 使用记录相关方法
  async saveUsageLog(log: Omit<UsageLog, 'id'>): Promise<number> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare(`
      INSERT INTO usage_logs 
      (app_id, start_time, end_time, duration, cpu_usage, memory_usage, date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run([
      log.appId,
      log.startTime,
      log.endTime || null,
      log.duration || null,
      log.cpuUsage || null,
      log.memoryUsage || null,
      log.date,
    ]);
    const lastId = this.db!.exec('SELECT last_insert_rowid() as id')[0]?.values[0]?.[0] as number || 0;
    stmt.free();
    this.save();
    return lastId;
  }

  async updateUsageLog(logId: number, endTime: number, duration: number): Promise<boolean> {
    try {
      await this.ensureInitialized();
      if (!this.db) {
        console.error('Database is null when trying to update usage log');
        return false;
      }
      const stmt = this.db.prepare(
        'UPDATE usage_logs SET end_time = ?, duration = ? WHERE id = ?'
      );
      stmt.run([endTime, duration, logId]);
      stmt.free();
      this.save();
      return true;
    } catch (error) {
      console.error('Error updating usage log:', error);
      // 如果数据库未初始化，记录错误但不抛出，避免影响监控流程
      if (error instanceof Error && error.message === 'Database not initialized') {
        console.warn('Database not initialized yet, skipping usage log update');
      }
      return false;
    }
  }

  /**
   * 获取应用的使用日志（详细记录）
   */
  async getAppUsageLogs(appId: string, limit: number = 100): Promise<UsageLog[]> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare(`
      SELECT * FROM usage_logs
      WHERE app_id = ?
      ORDER BY start_time DESC
      LIMIT ?
    `);
    stmt.bind([appId, limit]);
    const results: UsageLog[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as any;
      results.push({
        id: row.id,
        appId: row.app_id,
        startTime: row.start_time,
        endTime: row.end_time || undefined,
        duration: row.duration || undefined,
        cpuUsage: row.cpu_usage || undefined,
        memoryUsage: row.memory_usage || undefined,
        date: row.date,
      });
    }
    stmt.free();
    return results;
  }

  async getUsageStats(startDate: string, endDate: string): Promise<UsageLog[]> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare(`
      SELECT * FROM usage_logs 
      WHERE date >= ? AND date <= ?
      ORDER BY start_time DESC
    `);
    stmt.bind([startDate, endDate]);
    const results: UsageLog[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as any;
      results.push({
        id: row.id,
        appId: row.app_id,
        startTime: row.start_time,
        endTime: row.end_time || undefined,
        duration: row.duration || undefined,
        cpuUsage: row.cpu_usage || undefined,
        memoryUsage: row.memory_usage || undefined,
        date: row.date,
      });
    }
    stmt.free();
    return results;
  }

  async getTodayUsage(appId?: string): Promise<Array<{ appId: string; totalDuration: number }>> {
    await this.ensureInitialized();
    const today = new Date().toISOString().split('T')[0];
    let stmt;
    if (appId) {
      stmt = this.db!.prepare(`
        SELECT app_id as appId, SUM(duration) as totalDuration
        FROM usage_logs
        WHERE date = ? AND app_id = ?
        GROUP BY app_id
      `);
      stmt.bind([today, appId]);
    } else {
      stmt = this.db!.prepare(`
        SELECT app_id as appId, SUM(duration) as totalDuration
        FROM usage_logs
        WHERE date = ?
        GROUP BY app_id
        ORDER BY totalDuration DESC
      `);
      stmt.bind([today]);
    }
    const results: Array<{ appId: string; totalDuration: number }> = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as any;
      results.push({
        appId: row.appId,
        totalDuration: row.totalDuration || 0,
      });
    }
    stmt.free();
    return results;
  }

  async getUsageTrend(days: number): Promise<Array<{ date: string; totalDuration: number }>> {
    await this.ensureInitialized();
    // sql.js 不支持 date() 函数，需要手动计算日期
    const today = new Date();
    const results: Array<{ date: string; totalDuration: number }> = [];
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const stmt = this.db!.prepare(`
        SELECT SUM(duration) as totalDuration
        FROM usage_logs
        WHERE date = ?
      `);
      stmt.bind([dateStr]);
      if (stmt.step()) {
        const row = stmt.getAsObject() as any;
        results.push({
          date: dateStr,
          totalDuration: row.totalDuration || 0,
        });
      }
      stmt.free();
    }
    
    return results;
  }

  // 限制规则相关方法
  async saveRestrictionRule(rule: RestrictionRule): Promise<boolean> {
    try {
      await this.ensureInitialized();
      const now = Date.now();
      if (rule.id) {
        const stmt = this.db!.prepare(`
          UPDATE restriction_rules SET
            app_id = ?, category = ?, rule_type = ?,
            max_daily_duration = ?, max_single_duration = ?,
            max_daily_count = ?, allowed_time_start = ?,
            allowed_time_end = ?, break_duration = ?,
            break_interval = ?, is_enabled = ?,
            updated_at = ?
          WHERE id = ?
        `);
        stmt.run([
          rule.appId || null,
          rule.category || null,
          rule.ruleType,
          rule.maxDailyDuration || null,
          rule.maxSingleDuration || null,
          rule.maxDailyCount || null,
          rule.allowedTimeStart || null,
          rule.allowedTimeEnd || null,
          rule.breakDuration || null,
          rule.breakInterval || null,
          rule.isEnabled,
          now,
          rule.id,
        ]);
        stmt.free();
      } else {
        const stmt = this.db!.prepare(`
          INSERT INTO restriction_rules
          (app_id, category, rule_type, max_daily_duration, max_single_duration,
           max_daily_count, allowed_time_start, allowed_time_end,
           break_duration, break_interval, is_enabled, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        stmt.run([
          rule.appId || null,
          rule.category || null,
          rule.ruleType,
          rule.maxDailyDuration || null,
          rule.maxSingleDuration || null,
          rule.maxDailyCount || null,
          rule.allowedTimeStart || null,
          rule.allowedTimeEnd || null,
          rule.breakDuration || null,
          rule.breakInterval || null,
          rule.isEnabled,
          now,
          now,
        ]);
        stmt.free();
      }
      this.save();
      return true;
    } catch (error) {
      console.error('Error saving restriction rule:', error);
      return false;
    }
  }

  async getRestrictionRules(): Promise<RestrictionRule[]> {
    await this.ensureInitialized();
    const stmt = this.db!.prepare('SELECT * FROM restriction_rules ORDER BY created_at DESC');
    const results: RestrictionRule[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as any;
      results.push({
        id: row.id,
        appId: row.app_id || undefined,
        category: row.category || undefined,
        ruleType: row.rule_type as 'app' | 'category',
        maxDailyDuration: row.max_daily_duration || undefined,
        maxSingleDuration: row.max_single_duration || undefined,
        maxDailyCount: row.max_daily_count || undefined,
        allowedTimeStart: row.allowed_time_start || undefined,
        allowedTimeEnd: row.allowed_time_end || undefined,
        breakDuration: row.break_duration || undefined,
        breakInterval: row.break_interval || undefined,
        isEnabled: row.is_enabled || 1,
        createdAt: row.created_at || undefined,
        updatedAt: row.updated_at || undefined,
      });
    }
    stmt.free();
    return results;
  }

  /**
   * 获取应用的详细使用统计（用于限制规则显示）
   */
  async getAppRestrictionStats(appId: string, rule: RestrictionRule): Promise<{
    usageCount: number;
    totalDuration: number;
    remainingCount: number | null;
    remainingDuration: number | null;
  }> {
    await this.ensureInitialized();
    const today = new Date().toISOString().split('T')[0];
    const now = Date.now();
    
    // 获取今日所有使用记录（包括正在进行的会话）
    const logsStmt = this.db!.prepare(`
      SELECT id, start_time, end_time, duration
      FROM usage_logs
      WHERE date = ? AND app_id = ?
      ORDER BY start_time DESC
    `);
    logsStmt.bind([today, appId]);
    
    let usageCount = 0;
    let totalDuration = 0;
    
    while (logsStmt.step()) {
      const row = logsStmt.getAsObject() as any;
      const startTime = row.start_time;
      const endTime = row.end_time;
      const duration = row.duration;
      
      // 如果duration > 0，说明会话已结束
      if (duration && duration > 0) {
        usageCount++;
        totalDuration += duration;
      } else if (startTime && (!endTime || endTime === null)) {
        // 如果endTime为null或未设置，说明会话正在进行中
        // 计算从startTime到现在的时长
        const currentDuration = Math.floor((now - startTime) / 1000); // 秒
        if (currentDuration > 0) {
          usageCount++; // 正在进行的会话也算一次
          totalDuration += currentDuration;
        }
      } else if (startTime && endTime && (!duration || duration === 0)) {
        // 如果endTime有值但duration为0或null，计算实际时长
        const actualDuration = Math.floor((endTime - startTime) / 1000);
        if (actualDuration > 0) {
          usageCount++;
          totalDuration += actualDuration;
        }
      }
    }
    logsStmt.free();

    // 计算剩余次数和剩余时长
    let remainingCount: number | null = null;
    let remainingDuration: number | null = null;

    if (rule.maxDailyCount) {
      remainingCount = Math.max(0, rule.maxDailyCount - usageCount);
    }

    if (rule.maxDailyDuration) {
      remainingDuration = Math.max(0, rule.maxDailyDuration - totalDuration);
    }

    return {
      usageCount,
      totalDuration,
      remainingCount,
      remainingDuration,
    };
  }

  /**
   * 获取分类的详细使用统计
   */
  async getCategoryRestrictionStats(category: string, rule: RestrictionRule): Promise<{
    usageCount: number;
    totalDuration: number;
    remainingCount: number | null;
    remainingDuration: number | null;
  }> {
    await this.ensureInitialized();
    const today = new Date().toISOString().split('T')[0];
    const now = Date.now();
    
    // 获取该分类下的所有应用
    const apps = await this.getApps();
    const categoryApps = apps.filter(app => app.category === category);
    const appIds = categoryApps.map(app => app.id);

    if (appIds.length === 0) {
      return {
        usageCount: 0,
        totalDuration: 0,
        remainingCount: rule.maxDailyCount || null,
        remainingDuration: rule.maxDailyDuration || null,
      };
    }

    // 获取今日使用次数和总时长（所有该分类的应用，包括正在进行的会话）
    let usageCount = 0;
    let totalDuration = 0;

    for (const appId of appIds) {
      const logsStmt = this.db!.prepare(`
        SELECT id, start_time, end_time, duration
        FROM usage_logs
        WHERE date = ? AND app_id = ?
        ORDER BY start_time DESC
      `);
      logsStmt.bind([today, appId]);
      
      while (logsStmt.step()) {
        const row = logsStmt.getAsObject() as any;
        const startTime = row.start_time;
        const endTime = row.end_time;
        const duration = row.duration;
        
        // 如果duration > 0，说明会话已结束
        if (duration && duration > 0) {
          usageCount++;
          totalDuration += duration;
        } else if (startTime && !endTime) {
          // 如果endTime为null，说明会话正在进行中
          // 计算从startTime到现在的时长
          const currentDuration = Math.floor((now - startTime) / 1000); // 秒
          if (currentDuration > 0) {
            usageCount++; // 正在进行的会话也算一次
            totalDuration += currentDuration;
          }
        }
      }
      logsStmt.free();
    }

    // 计算剩余次数和剩余时长
    let remainingCount: number | null = null;
    let remainingDuration: number | null = null;

    if (rule.maxDailyCount) {
      remainingCount = Math.max(0, rule.maxDailyCount - usageCount);
    }

    if (rule.maxDailyDuration) {
      remainingDuration = Math.max(0, rule.maxDailyDuration - totalDuration);
    }

    return {
      usageCount,
      totalDuration,
      remainingCount,
      remainingDuration,
    };
  }

      async deleteRestrictionRule(ruleId: number): Promise<boolean> {
        try {
          await this.ensureInitialized();
          const stmt = this.db!.prepare('DELETE FROM restriction_rules WHERE id = ?');
          stmt.run([ruleId]);
          stmt.free();
          this.save();
          return true;
        } catch (error) {
          console.error('Error deleting restriction rule:', error);
          return false;
        }
      }

      // 清理重复的应用（基于核心名称）
      async cleanDuplicateApps(): Promise<number> {
        try {
          await this.ensureInitialized();
          const allApps = await this.getApps();
          const appMap = new Map<string, App>(); // key: core_name
          const processNameMap = new Map<string, App>(); // key: normalized_process_name -> app
          const duplicates: string[] = [];
          
          // 第一遍：基于进程名（不区分大小写）合并
          for (const app of allApps) {
            const normalizedProcessName = app.processName.toLowerCase();
            const existing = processNameMap.get(normalizedProcessName);
            
            if (!existing) {
              // 首次遇到这个进程名，直接添加
              processNameMap.set(normalizedProcessName, app);
            } else {
              // 已存在相同进程名（大小写不同），合并
              // 保留名称更完整、路径更准确的那个
              if (app.name.length > existing.name.length || 
                  (app.path && !existing.path) ||
                  (app.path && existing.path && app.path.length > existing.path.length)) {
                // 当前应用信息更好，替换
                duplicates.push(existing.id);
                processNameMap.set(normalizedProcessName, app);
              } else {
                // 现有应用信息更好，保留
                duplicates.push(app.id);
              }
            }
          }

          // 提取核心名称的函数（与 windowsAppScanner 中的逻辑一致）
          const extractCoreName = (name: string): string => {
            let coreName = name.toLowerCase().trim();
            coreName = coreName.replace(/\s*(cc\s*)?\d{4}.*$/i, '');
            coreName = coreName.replace(/\s*v?\d+\.\d+.*$/, '');
            coreName = coreName.replace(/\s*version\s*\d+.*$/i, '');
            const suffixes = [
              'installer', 'setup', 'uninstaller', 'updater', 'update',
              'helper', 'service', 'launcher', 'tool', 'utility', 'runtime',
              'support', 'component', 'extension', 'plugin'
            ];
            for (const suffix of suffixes) {
              const regex = new RegExp(`\\s+${suffix}\\s*$`, 'i');
              coreName = coreName.replace(regex, '');
            }
            coreName = coreName.replace(/[^\w\u4e00-\u9fa5]/g, '');
            return coreName.trim();
          };

          // 找出重复的应用
          for (const app of allApps) {
            const coreName = extractCoreName(app.name);
            if (!coreName || coreName.length === 0) {
              duplicates.push(app.id);
              continue;
            }

            if (!appMap.has(coreName)) {
              appMap.set(coreName, app);
            } else {
              // 已存在，判断哪个是主程序
              const existing = appMap.get(coreName)!;
              const currentName = app.name.toLowerCase();
              const existingName = existing.name.toLowerCase();

              // 检查是否是辅助组件
              const skipKeywords = [
                'update', 'updater', 'installer', 'helper', 'service', 'launcher', 'setup',
                'uninstall', 'config', 'tool', 'daemon', 'background', 'monitor', 'tray',
                'notifier', 'runtime', 'support', 'component', 'extension', 'plugin'
              ];

              const currentIsAuxiliary = skipKeywords.some(keyword => currentName.includes(keyword));
              const existingIsAuxiliary = skipKeywords.some(keyword => existingName.includes(keyword));

              if (currentIsAuxiliary && !existingIsAuxiliary) {
                // 当前是辅助组件，保留现有的主程序
                duplicates.push(app.id);
              } else if (!currentIsAuxiliary && existingIsAuxiliary) {
                // 现有是辅助组件，替换为当前的主程序
                duplicates.push(existing.id);
                appMap.set(coreName, app);
              } else {
                // 都是主程序或都是辅助组件，选择名称更短的
                if (app.name.length < existing.name.length) {
                  duplicates.push(existing.id);
                  appMap.set(coreName, app);
                } else {
                  duplicates.push(app.id);
                }
              }
            }
          }

          // 删除重复的应用
          let deletedCount = 0;
          if (duplicates.length > 0) {
            const stmt = this.db!.prepare('DELETE FROM apps WHERE id = ?');
            for (const appId of duplicates) {
              stmt.run([appId]);
              deletedCount++;
            }
            stmt.free();
            this.save();
          }

          console.log(`清理了 ${deletedCount} 个重复应用`);
          return deletedCount;
        } catch (error) {
          console.error('Error cleaning duplicate apps:', error);
          return 0;
        }
      }

      // 删除所有应用（用于重新扫描）
      async clearAllApps(): Promise<boolean> {
        try {
          await this.ensureInitialized();
          const stmt = this.db!.prepare('DELETE FROM apps');
          stmt.run();
          stmt.free();
          this.save();
          console.log('已清空所有应用数据');
          return true;
        } catch (error) {
          console.error('Error clearing apps:', error);
          return false;
        }
      }

      // 删除指定应用
      async deleteApp(appId: string): Promise<boolean> {
        try {
          await this.ensureInitialized();
          const stmt = this.db!.prepare('DELETE FROM apps WHERE id = ?');
          stmt.run([appId]);
          stmt.free();
          this.save();
          console.log(`已删除应用: ${appId}`);
          return true;
        } catch (error) {
          console.error('Error deleting app:', error);
          return false;
        }
      }

      close() {
    if (this.db) {
      this.save();
      this.db.close();
      this.db = null;
    }
  }
}
