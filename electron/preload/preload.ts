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
}

// 暴露 API 到渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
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
} as ElectronAPI);

// 类型声明
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

