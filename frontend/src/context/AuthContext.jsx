import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authAPI, notificationAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('nexora_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotificationsCount = useCallback(async () => {
    if (!localStorage.getItem('nexora_access_token')) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await notificationAPI.list({ unread: 1 });
      setUnreadCount(res.data.unread_count || 0);
    } catch {
      // ignore transient errors
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('nexora_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await authAPI.me();
      setUser(res.data);
      localStorage.setItem('nexora_user', JSON.stringify(res.data));
      await refreshNotificationsCount();
    } catch {
      localStorage.removeItem('nexora_access_token');
      localStorage.removeItem('nexora_refresh_token');
      localStorage.removeItem('nexora_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshNotificationsCount]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const setSession = (data) => {
    if (data?.tokens?.access) {
      localStorage.setItem('nexora_access_token', data.tokens.access);
    }
    if (data?.tokens?.refresh) {
      localStorage.setItem('nexora_refresh_token', data.tokens.refresh);
    }
    if (data?.user) {
      localStorage.setItem('nexora_user', JSON.stringify(data.user));
      setUser(data.user);
    }
    refreshNotificationsCount();
  };

  const login = async (credentials) => {
    const res = await authAPI.login(credentials);
    setSession(res.data);
    return res.data;
  };

  const registerCustomer = async (payload) => {
    const res = await authAPI.registerCustomer(payload);
    setSession(res.data);
    return res.data;
  };

  const registerProvider = async (payload) => {
    const res = await authAPI.registerProvider(payload);
    setSession(res.data);
    return res.data;
  };

  const logout = async () => {
    const refresh = localStorage.getItem('nexora_refresh_token');
    try {
      if (refresh) {
        await authAPI.logout(refresh);
      }
    } catch {
      // clear local session regardless
    } finally {
      localStorage.removeItem('nexora_access_token');
      localStorage.removeItem('nexora_refresh_token');
      localStorage.removeItem('nexora_user');
      setUser(null);
      setUnreadCount(0);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        setUnreadCount,
        refreshProfile,
        refreshNotificationsCount,
        login,
        registerCustomer,
        registerProvider,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
