import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { profileFromRow, readingToRow, type HealthProfile, type ReadingValues, type TempUnit } from '@trivitha/shared';
import { isNetworkError, readCache, writeCache } from './cache';
import { useSession } from './session';
import { supabase } from './supabase';

export type Pending = { id: string; profileId: string; values: ReadingValues; queuedAt: number };
export type Status = { updatedAt: number; fetching: boolean; failed: boolean };
type Ctx = {
  profiles: HealthProfile[]; active: HealthProfile | null; setActive: (id: string) => void; unit: TempUnit; tz: string; reload: () => Promise<void>;
  status: Status; outbox: Pending[]; queue: (p: Pending) => void; retryOutbox: () => Promise<void>; discardPending: (id: string) => void; version: number;
};
const ProfilesContext = createContext<Ctx>({
  profiles: [], active: null, setActive: () => {}, unit: 'C', tz: 'UTC', reload: async () => {}, status: { updatedAt: 0, fetching: false, failed: false },
  outbox: [], queue: () => {}, retryOutbox: async () => {}, discardPending: () => {}, version: 0,
});
export const useProfiles = () => useContext(ProfilesContext);

export function ProfilesProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const uid = session?.user.id;
  const [profiles, setProfiles] = useState<HealthProfile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [unit, setUnit] = useState<TempUnit>('C');
  const [status, setStatus] = useState<Status>({ updatedAt: 0, fetching: true, failed: false });
  const [outbox, setOutbox] = useState<Pending[]>([]);
  const [version, setVersion] = useState(0);
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', []);

  // 1. Show what was seen last time straight away.
  useEffect(() => {
    if (!uid) return;
    (async () => {
      const c = await readCache<{ profiles: HealthProfile[]; unit: TempUnit }>(uid, 'base');
      if (c) { setProfiles(c.data.profiles); setUnit(c.data.unit); setStatus((s) => ({ ...s, updatedAt: c.at })); }
      const a = await AsyncStorage.getItem(`trivitha-active:${uid}`); if (a) setActiveId(a);
      const o = await AsyncStorage.getItem(`trivitha-outbox:${uid}`); if (o) setOutbox(JSON.parse(o));
    })();
  }, [uid]);

  // 2. Then refresh from the account.
  const reload = useCallback(async () => {
    if (!uid) return;
    setStatus((s) => ({ ...s, fetching: true }));
    const [p, a] = await Promise.all([
      supabase.from('health_profiles').select('*').is('archived_at', null).order('created_at'),
      supabase.from('accounts').select('temperature_unit').eq('id', uid).maybeSingle(),
    ]);
    if (p.error || a.error) { setStatus((s) => ({ ...s, fetching: false, failed: true })); return; }
    const list = (p.data ?? []).map(profileFromRow), u: TempUnit = a.data?.temperature_unit === 'F' ? 'F' : 'C';
    setProfiles(list); setUnit(u);
    setStatus({ updatedAt: Date.now(), fetching: false, failed: false });
    writeCache(uid, 'base', { profiles: list, unit: u });
  }, [uid]);
  useEffect(() => { reload(); }, [reload]);

  const active = profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;
  const setActive = (id: string) => { setActiveId(id); if (uid) AsyncStorage.setItem(`trivitha-active:${uid}`, id); };

  // Readings that could not be sent are kept here and retried, never dropped.
  const ref = useRef(outbox); ref.current = outbox;
  const update = useCallback((list: Pending[]) => {
    ref.current = list; setOutbox(list);
    if (uid) (list.length ? AsyncStorage.setItem(`trivitha-outbox:${uid}`, JSON.stringify(list)) : AsyncStorage.removeItem(`trivitha-outbox:${uid}`));
  }, [uid]);
  const queue = useCallback((p: Pending) => update([...ref.current, p]), [update]);
  const discardPending = useCallback((id: string) => update(ref.current.filter((p) => p.id !== id)), [update]);
  const retryOutbox = useCallback(async () => {
    for (const p of [...ref.current]) {
      const { error } = await supabase.from('readings').insert({ id: p.id, profile_id: p.profileId, ...readingToRow(p.values) });
      if (!error || error.code === '23505') { discardPending(p.id); setVersion((v) => v + 1); } // 23505: an earlier try had already reached the server
      else if (isNetworkError(error)) break;
    }
  }, [discardPending]);
  useEffect(() => {
    if (!outbox.length) return;
    retryOutbox();
    const t = setInterval(retryOutbox, 30_000);
    const app = AppState.addEventListener('change', (s) => s === 'active' && retryOutbox());
    return () => { clearInterval(t); app.remove(); };
  }, [outbox.length > 0, retryOutbox]); // eslint-disable-line react-hooks/exhaustive-deps

  return <ProfilesContext.Provider value={{ profiles, active, setActive, unit, tz, reload, status, outbox, queue, retryOutbox, discardPending, version }}>{children}</ProfilesContext.Provider>;
}
