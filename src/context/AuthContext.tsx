import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshAdminStatus: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkAdmin = useCallback(async (activeSession: Session | null): Promise<boolean> => {
    if (!supabase || !activeSession?.user) {
      setIsAdmin(false);
      return false;
    }
    const { data, error } = await supabase.rpc('is_admin');
    if (error) {
      setIsAdmin(false);
      return false;
    }
    const allowed = Boolean(data);
    setIsAdmin(allowed);
    return allowed;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      await checkAdmin(data.session);
      if (mounted) setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setLoading(true);
      await checkAdmin(nextSession);
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [checkAdmin]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ error: string | null }> => {
      if (!supabase) {
        return {
          error:
            'Chưa cấu hình Supabase. Hãy thiết lập VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trước khi đăng nhập.',
        };
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        return { error: 'Email hoặc mật khẩu không chính xác.' };
      }
      const allowed = await checkAdmin(data.session);
      if (!allowed) {
        await supabase.auth.signOut();
        setSession(null);
        return { error: 'Tài khoản này không có quyền quản trị viên (ADMIN).' };
      }
      setSession(data.session);
      return { error: null };
    },
    [checkAdmin]
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setIsAdmin(false);
  }, []);

  const refreshAdminStatus = useCallback(async () => checkAdmin(session), [checkAdmin, session]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isAdmin,
        loading,
        signIn,
        signOut,
        refreshAdminStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
