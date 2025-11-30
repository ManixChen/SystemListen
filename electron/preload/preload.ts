import { contextBridge, ipcRenderer } from 'electron';

// 定义 API 类型
export interface ElectronAPI {
  getActiveApp: () => Promise<any>;
  getApps: () => Promise<any[]>;
  scanWindowsApps: () => Promise<{ success: boolean; count: number; message: string }>;
  getUsageStats: (startDate: string, endDate: string) => Promise<any[]>;
  updateAppCategory: (appId: string, category: string, subCategory?: string) => Promise<boolean>;
  batchUpdateAppCategory: (appIds: string[], category: string, subCategory?: string) => Promise<boolean>;
  getCategories: () => Promise<any[]>;
  setRestrictionRule: (rule: any) => Promise<boolean>;
  getRestrictionRules: () => Promise<any[]>;
  deleteRestrictionRule: (ruleId: number) => Promise<boolean>;
  lockApp: (appId: string) => Promise<boolean>;
  getTodayUsage: (appId?: string) => Promise<any[]>;
  getUsageTrend: (days: number) => Promise<any[]>;
  getAppRestrictionStats: (appId: string, ruleId: number) => Promise<any>;
  getCategoryRestrictionStats: (category: string, ruleId: number) => Promise<any>;
  getProcesses: () => Promise<any[]>;
  cleanDuplicateApps: () => Promise<{ success: boolean; count: number; message: string }>;
  clearAllApps: () => Promise<{ success: boolean; message: string }>;
  launchApp: (appId: string) => Promise<{ success: boolean; message: string }>;
  deleteApp: (appId: string) => Promise<{ success: boolean; message: string }>;
  getAppUsageLogs: (appId: string, limit?: number) => Promise<any[]>;
  unlockApp: (appId: string, username: string, password: string) => Promise<boolean>;
}

// 暴露 API 到渲染进程
const electronAPI = {
  getActiveApp: () => ipcRenderer.invoke('get-active-app'),
  getApps: () => ipcRenderer.invoke('get-apps'),
  scanWindowsApps: () => ipcRenderer.invoke('scan-windows-apps'),
  getUsageStats: (startDate: string, endDate: string) =>
    ipcRenderer.invoke('get-usage-stats', startDate, endDate),
  updateAppCategory: (appId: string, category: string, subCategory?: string) =>
    ipcRenderer.invoke('update-app-category', appId, category, subCategory),
  batchUpdateAppCategory: (appIds: string[], category: string, subCategory?: string) =>
    ipcRenderer.invoke('batch-update-app-category', appIds, category, subCategory),
  getCategories: () => ipcRenderer.invoke('get-categories'),
  setRestrictionRule: (rule: any) => ipcRenderer.invoke('set-restriction-rule', rule),
  getRestrictionRules: () => ipcRenderer.invoke('get-restriction-rules'),
  deleteRestrictionRule: (ruleId: number) => ipcRenderer.invoke('delete-restriction-rule', ruleId),
  lockApp: (appId: string) => ipcRenderer.invoke('lock-app', appId),
  getTodayUsage: (appId?: string) => ipcRenderer.invoke('get-today-usage', appId),
  getUsageTrend: (days: number) => ipcRenderer.invoke('get-usage-trend', days),
  getAppRestrictionStats: (appId: string, ruleId: number) => ipcRenderer.invoke('get-app-restriction-stats', appId, ruleId),
  getCategoryRestrictionStats: (category: string, ruleId: number) => ipcRenderer.invoke('get-category-restriction-stats', category, ruleId),
  getProcesses: () => ipcRenderer.invoke('get-processes'),
  cleanDuplicateApps: () => ipcRenderer.invoke('clean-duplicate-apps'),
  clearAllApps: () => ipcRenderer.invoke('clear-all-apps'),
  launchApp: (appId: string) => ipcRenderer.invoke('launch-app', appId),
  deleteApp: (appId: string) => ipcRenderer.invoke('delete-app', appId),
  getAppUsageLogs: (appId: string, limit?: number) => ipcRenderer.invoke('get-app-usage-logs', appId, limit),
  unlockApp: (appId: string, username: string, password: string) => 
    ipcRenderer.invoke('unlock-app', appId, username, password),
} as ElectronAPI;

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// 暴露 IPC 监听器（用于锁屏事件）
contextBridge.exposeInMainWorld('electronIPC', {
  on: (channel: string, callback: (...args: any[]) => void) => {
    ipcRenderer.on(channel, (_, ...args) => callback(...args));
  },
  removeListener: (channel: string, callback: (...args: any[]) => void) => {
    ipcRenderer.removeListener(channel, callback);
  },
});

// 类型声明
declare global {
  interface Window {
    electronAPI: ElectronAPI;
    electronIPC?: {
      on: (channel: string, callback: (...args: any[]) => void) => void;
      removeListener: (channel: string, callback: (...args: any[]) => void) => void;
    };
  }
}

