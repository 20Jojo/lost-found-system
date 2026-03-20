import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '../lib/api';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      permissions: [],
      isAuthenticated: false,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await authApi.login(email, password);
          localStorage.setItem('access_token', data.access_token);
          localStorage.setItem('refresh_token', data.refresh_token);
          // Fetch permissions
          const permRes = await authApi.myPermissions();
          set({
            user: data.user,
            permissions: permRes.data.permissions,
            isAuthenticated: true,
            isLoading: false
          });
          return { success: true };
        } catch (err) {
          set({ isLoading: false });
          return { success: false, error: err.response?.data?.detail || 'Login failed' };
        }
      },

      register: async (userData) => {
        set({ isLoading: true });
        try {
          await authApi.register(userData);
          set({ isLoading: false });
          return { success: true };
        } catch (err) {
          set({ isLoading: false });
          return { success: false, error: err.response?.data?.detail || 'Registration failed' };
        }
      },

      logout: () => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        set({ user: null, permissions: [], isAuthenticated: false });
      },

      hasPermission: (permission) => {
        return get().permissions.includes(permission);
      },

      refreshUser: async () => {
        try {
          const { data } = await authApi.me();
          const permRes = await authApi.myPermissions();
          set({ user: data, permissions: permRes.data.permissions, isAuthenticated: true });
        } catch {
          get().logout();
        }
      },
    }),
    {
      name: 'auth-store',
      partialize: (state) => ({
        user: state.user,
        permissions: state.permissions,
        isAuthenticated: state.isAuthenticated
      }),
    }
  )
);
