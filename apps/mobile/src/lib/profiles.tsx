import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import {
  canWrite, invitationFromRow, profileAccessFromRow, profileFromRow, readingToRow, rolesFor, workspaceAccessFromRow,
  type AccessEntry, type HealthProfile, type Invitation, type ReadingValues, type Role, type TempUnit,
} from '@trivitha/shared';
import { isNetworkError, readCache, writeCache } from './cache';
import { useSession } from './session';
import { supabase } from './supabase';

type Base = { profiles: HealthProfile[]; unit: TempUnit; roles: Record<string, Role>; sharedBy: Record<string, string>; incoming: Invitation[]; email: string };
export type Pending = { id: string; profileId: string; values: ReadingValues; queuedAt: number };
export type Status = { updatedAt: number; fetching: boolean; failed: boolean };
type Ctx = {
  profiles: HealthProfile[]; active: HealthProfile | null; setActive: (id: string) => void; unit: TempUnit; tz: string; reload: () => Promise<void>;
  roles: Record<string, Role>; sharedBy: Record<string, string>; incoming: Invitation[]; email: string; canWriteActive: boolean;
  status: Status; outbox: Pending[]; queue: (p: Pending) => void; retryOutbox: () => Promise<void>; discardPending: (id: string) => void; version: number;
};
const ProfilesContext = createContext<Ctx>({
  profiles: [], active: null, setActive: () => {}, unit: 'C', tz: 'UTC', reload: async () => {}, roles: {}, sharedBy: {}, incoming: [], email: '', canWriteActive: true, status: { updatedAt: 0, fetching: false, failed: false },
  outbox: [], queue: () => {}, retryOutbox: async () => {}, discardPending: () => {}, version: 0,
});
export const useProfiles = () => useContext(ProfilesContext);

export function ProfilesProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const uid = session?.user.id;
  const [profiles, setProfiles] = useState<HealthProfile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [unit, setUnit] = useState<TempUnit>('C');
  const [roles, setRoles] = useState<Record<string, Role>>({});
  const [sharedBy, setSharedBy] = useState<Record<string, string>>({});
  const [incoming, setIncoming] = useState<Invitation[]>([]);
  const [status, setStatus] = useState<Status>({ updatedAt: 0, fetching: true, failed: false });
  const [outbox, setOutbox] = useState<Pending[]>([]);
  const [version, setVersion] = useState(0);
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', []);

  // 1. Show what was seen last time straight away.
  useEffect(() => {
    if (!uid) return;
    (async () => {
      const c = await readCache<Base>(uid, 'base');
      if (c) { apply(c.data); setStatus((s) => ({ ...s, updatedAt: c.at })); }
      const a = await AsyncStorage.getItem(`trivitha-active:${uid}`); if (a) setActiveId(a);
      const o = await AsyncStorage.getItem(`trivitha-outbox:${uid}`); if (o) setOutbox(JSON.parse(o));
    })();
  }, [uid]);

  const apply = (b: Base) => { setProfiles(b.profiles); setUnit(b.unit); setRoles(b.roles ?? {}); setSharedBy(b.sharedBy ?? {}); setIncoming(b.incoming ?? []); };

  // 2. Then refresh from the account.
  const reload = useCallback(async () => {
    if (!uid) return;
    setStatus((s) => ({ ...s, fetching: true }));
    const email = (session?.user.email ?? '').toLowerCase();
    const [p, a, pa, wa, inv] = await Promise.all([
      supabase.from('health_profiles').select('*').is('archived_at', null).order('created_at'),
      supabase.from('accounts').select('temperature_unit').eq('id', uid).maybeSingle(),
      supabase.from('profile_access').select('*').eq('user_id', uid),
      supabase.from('workspace_access').select('*').eq('user_id', uid),
      supabase.from('profile_invitations').select('*').eq('status', 'pending').eq('email', email),
    ]);
    if (p.error || a.error || pa.error || wa.error || inv.error) { setStatus((s) => ({ ...s, fetching: false, failed: true })); return; }
    const list = (p.data ?? []).map(profileFromRow), u: TempUnit = a.data?.temperature_unit === 'F' ? 'F' : 'C';
    const mine: AccessEntry[] = [...(pa.data ?? []).map(profileAccessFromRow), ...(wa.data ?? []).map(workspaceAccessFromRow)];
    const by: Record<string, string> = {};
    for (const pr of list) { const e = mine.find((x) => (x.kind === 'profile' ? x.profileId === pr.id : x.ownerId === pr.ownerId)); if (e?.sharedByName) by[pr.id] = e.sharedByName; }
    const b: Base = { profiles: list, unit: u, roles: rolesFor(uid, list, mine), sharedBy: by, incoming: (inv.data ?? []).map(invitationFromRow), email };
    apply(b);
    setStatus({ updatedAt: Date.now(), fetching: false, failed: false });
    writeCache(uid, 'base', b);
  }, [uid, session?.user.email]); // eslint-disable-line react-hooks/exhaustive-deps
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

  return <ProfilesContext.Provider value={{ profiles, active, setActive, unit, tz, reload, roles, sharedBy, incoming, email: (session?.user.email ?? '').toLowerCase(), canWriteActive: canWrite(active ? roles[active.id] : null), status, outbox, queue, retryOutbox, discardPending, version }}>{children}</ProfilesContext.Provider>;
}
