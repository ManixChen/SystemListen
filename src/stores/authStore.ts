import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface User {
  id: number;
  username: string;
  role: 'super_admin' | 'operator';
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  setUser: (user: User | null) => void;
  logout: () => void;
  hasPermission: (permission: 'view' | 'edit' | 'admin') => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      logout: () => set({ user: null, isAuthenticated: false }),
      hasPermission: (permission) => {
        const { user } = get();
        if (!user) return false;
        
        if (permission === 'admin') {
          return user.role === 'super_admin';
        }
        
        // 操作员可以查看，但不能编辑
        if (permission === 'view') {
          return true; // 所有已登录用户都可以查看
        }
        
        // 只有超管可以编辑
        if (permission === 'edit') {
          return user.role === 'super_admin';
        }
        
        return false;
      },
    }),
    {
      name: 'systemlisten-auth',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

