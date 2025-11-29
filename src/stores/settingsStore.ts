import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface SettingsState {
  themeMode: 'light' | 'dark' | 'system';
  language: string;
  monitoringInterval: number;
  setThemeMode: (mode: 'light' | 'dark' | 'system') => void;
  setLanguage: (lang: string) => void;
  setMonitoringInterval: (interval: number) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      language: 'zh-CN',
      monitoringInterval: 3000,
      setThemeMode: (mode) => set({ themeMode: mode }),
      setLanguage: (lang) => set({ language: lang }),
      setMonitoringInterval: (interval) => set({ monitoringInterval: interval }),
    }),
    {
      name: 'systemlisten-settings',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

