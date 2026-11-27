import type { Session, User } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';

interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  displayName: string;
}

const AuthContext = createContext<AuthState>({ session: null, user: null, loading: true, displayName: '' });

export function nameFromUser(user: User | null) {
  if (!user) return '';
  const meta = user.user_metadata ?? {};
  const full = (meta.full_name ?? meta.name ?? '') as string;
  if (full.trim()) return full.trim();
  return user.email?.split('@')[0] ?? '';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const user = session?.user ?? null;
  return (
    <AuthContext.Provider value={{ session, user, loading, displayName: nameFromUser(user) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
