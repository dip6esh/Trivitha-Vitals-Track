import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { wipeCache } from './cache';
import { supabase } from './supabase';

type Ctx = { session: Session | null; loading: boolean; signOut: () => Promise<void> };
const SessionContext = createContext<Ctx>({ session: null, loading: true, signOut: async () => {} });
export const useSession = () => useContext(SessionContext);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // A session that ends by itself keeps unsent readings so they are not lost.
      if (event === 'SIGNED_OUT') wipeCache({ keepOutbox: true });
      setSession(s);
    });
    // Refresh tokens only while the app is open.
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => { sub.subscription.unsubscribe(); app.remove(); };
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      // Offline: the server cannot be told, but the session still ends on this phone.
      const keys = await AsyncStorage.getAllKeys();
      await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('sb-')));
      setSession(null);
    }
    await wipeCache();
  }, []);

  return <SessionContext.Provider value={{ session, loading, signOut }}>{children}</SessionContext.Provider>;
}
