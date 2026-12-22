
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, loadTokens, post, saveTokens, setSessionExpiredHandler } from './api';
import { registerForPush } from './push';
import { User } from './types';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, roomNumber: string) => Promise<void>;
  verifyOtp: (email: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(async () => {
    try {
      await post('/auth/logout');
    } catch {
      // Offline or expired session
    }
    await saveTokens(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));

    (async () => {
      if (await loadTokens()) {
        try {
          setUser(await api<User>('/auth/me'));
        } catch {
          await saveTokens(null);
        }
      }
      setLoading(false);
    })();

    return () => setSessionExpiredHandler(null);
  }, []);

  useEffect(() => {
    if (user) void registerForPush();
  }, [user]);

  const finish = async (res: {
    accessToken: string;
    refreshToken: string;
    user: User;
  }) => {
    await saveTokens({
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
    });
    setUser(res.user);
  };

  const value = useMemo<AuthState>(() => ({
    user,
    loading,
    logout,
    setUser,

    login: async (email, password) => {
      await finish(
        await post('/auth/login', {
          email: email.trim(),
          password,
        }),
      );
    },

    register: async (name, email, password, roomNumber) => {
      await post('/auth/register', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        roomNumber: roomNumber.trim(),
      });
    },

    verifyOtp: async (email, otp) => {
      await finish(
        await post('/auth/verify-otp', {
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
        }),
      );
    },
  }), [user, loading, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
