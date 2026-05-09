import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { User, UserRole } from '@/types';
import * as api from '@/services/api';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthContextType extends AuthState {
  signIn: (username: string, password: string, expectedRole?: string) => Promise<void>;
  signUp: (data: Record<string, string>) => Promise<void>;
  signOut: () => Promise<void>;
  selectedRole: UserRole | null;
  setSelectedRole: (role: UserRole | null) => void;
  refreshProfile: () => Promise<void>;
  updateUser: (updated: User) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isLoading: true,
    isAuthenticated: false,
  });
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const token = await api.getToken();
      if (token) {
        const user = await api.getProfile();
        setState({ user, token, isLoading: false, isAuthenticated: true });
      } else {
        setState((prev) => ({ ...prev, isLoading: false }));
      }
    } catch {
      await api.removeToken();
      setState({ user: null, token: null, isLoading: false, isAuthenticated: false });
    }
  };

  const signIn = useCallback(async (username: string, password: string, expectedRole?: string) => {
    const response = await api.login(username, password);
    if (expectedRole && response.user.role !== expectedRole) {
      const label = expectedRole === 'Staff' ? 'Clinic Staff' : expectedRole;
      throw new Error(`This account is not registered as a ${label}. Please select the correct role and try again.`);
    }
    await api.setToken(response.access_token);
    setState({
      user: response.user,
      token: response.access_token,
      isLoading: false,
      isAuthenticated: true,
    });
  }, []);

  const signUp = useCallback(async (data: Record<string, string>) => {
    await api.register(data);
  }, []);

  const signOut = useCallback(async () => {
    await api.removeToken();
    setState({ user: null, token: null, isLoading: false, isAuthenticated: false });
    setSelectedRole(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const user = await api.getProfile();
      setState((prev) => ({ ...prev, user }));
    } catch {
      // ignore
    }
  }, []);

  const updateUser = useCallback((updated: User) => {
    setState((prev) => ({ ...prev, user: updated }));
  }, []);

  return (
    <AuthContext.Provider
      value={{ ...state, signIn, signUp, signOut, selectedRole, setSelectedRole, refreshProfile, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
