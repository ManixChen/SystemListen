import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface SettingsState {
  themeMode: 'light' | 'dark' | 'system';
  language: string;
  monitoringInterval: number;
  unlockMode: 'auto' | 'admin';
  autoUnlockMinutes: number;
  setThemeMode: (mode: 'light' | 'dark' | 'system') => void;
  setLanguage: (lang: string) => void;
  setMonitoringInterval: (interval: number) => void;
  setUnlockMode: (mode: 'auto' | 'admin') => void;
  setAutoUnlockMinutes: (minutes: number) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      language: 'zh-CN',
      monitoringInterval: 3000,
      unlockMode: 'auto' as 'auto' | 'admin',
      autoUnlockMinutes: 5,
      setThemeMode: (mode) => set({ themeMode: mode }),
      setLanguage: (lang) => set({ language: lang }),
      setMonitoringInterval: (interval) => set({ monitoringInterval: interval }),
      setUnlockMode: (mode) => set({ unlockMode: mode }),
      setAutoUnlockMinutes: (minutes) => set({ autoUnlockMinutes: minutes }),
    }),
    {
      name: 'systemlisten-settings',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

