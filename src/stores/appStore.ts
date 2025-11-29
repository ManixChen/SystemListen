import { create } from 'zustand';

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
}

interface AppState {
  apps: App[];
  activeApp: App | null;
  loading: boolean;
  setApps: (apps: App[]) => void;
  setActiveApp: (app: App | null) => void;
  setLoading: (loading: boolean) => void;
  updateAppCategory: (appId: string, category: string, subCategory?: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  apps: [],
  activeApp: null,
  loading: false,
  setApps: (apps) => set({ apps }),
  setActiveApp: (app) => set({ activeApp: app }),
  setLoading: (loading) => set({ loading }),
  updateAppCategory: (appId, category, subCategory) =>
    set((state) => ({
      apps: state.apps.map((app) =>
        app.id === appId ? { ...app, category, subCategory } : app
      ),
    })),
}));

