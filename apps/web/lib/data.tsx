'use client';
import { QueryClient, useQuery, useQueryClient, type QueryClient as QC } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { del, get, keys, set } from 'idb-keyval';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  canWrite, invitationFromRow, profileAccessFromRow, profileFromRow, profileToRow, readingFromRow, readingToRow, rolesFor, workspaceAccessFromRow,
  type AccessEntry, type HealthProfile, type Invitation, type ProfileInput, type Reading, type ReadingValues, type Role, type ShareRole, type TempUnit,
} from '@trivitha/shared';
import { getSupabase } from './supabase/browser';

// ---------- What is kept on this device ----------
// The last-seen data is stored in this browser so the app opens instantly, then refreshes quietly.
// It is tied to the signed-in user, expires after 7 days, and is wiped on log out.
const CACHE_PREFIX = 'trivitha-cache-v1:';
const MAX_AGE = 7 * 24 * 3600 * 1000;
export const readingsKey = (pid: string | undefined) => ['readings', pid] as const;

export async function wipeLocalData(opts: { keepOutbox?: boolean } = {}) {
  try { for (const k of await keys()) if (typeof k === 'string' && k.startsWith(CACHE_PREFIX)) await del(k); } catch {}
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('trivitha-') && !(opts.keepOutbox && k.startsWith('trivitha-outbox:'))).forEach((k) => localStorage.removeItem(k));
  } catch {}
}

/** undefined while checking, null when signed out, otherwise the user id. */
export function useUid() {
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const sb = getSupabase();
    sb.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        // A session that ends by itself keeps unsent readings, so they are not lost; an explicit log out clears them first.
        wipeLocalData({ keepOutbox: true });
        setTimeout(() => wipeLocalData({ keepOutbox: true }), 1500); // a delayed cache write may land just after the first wipe
        setUid(null);
      } else if (session) setUid(session.user.id);
    });
    return () => sub.subscription.unsubscribe();
  }, []);
  return uid;
}

// ---------- Unsent readings ----------
export type Pending = { id: string; profileId: string; values: ReadingValues; queuedAt: number };
const outboxKey = (uid: string) => `trivitha-outbox:${uid}`;
const loadOutbox = (uid: string): Pending[] => { try { return JSON.parse(localStorage.getItem(outboxKey(uid)) ?? '[]'); } catch { return []; } };
const saveOutbox = (uid: string, list: Pending[]) => { try { list.length ? localStorage.setItem(outboxKey(uid), JSON.stringify(list)) : localStorage.removeItem(outboxKey(uid)); } catch {} };
const isNetworkError = (e: { message?: string } | null) => !!e && (!navigator.onLine || /fetch|network|load failed|timeout/i.test(e.message ?? ''));

// ---------- Context ----------
type Base = { username: string; unit: TempUnit; profiles: HealthProfile[]; roles: Record<string, Role>; sharedBy: Record<string, string>; incoming: Invitation[]; email: string };
type Ctx = {
  uid: string; tz: string; username: string; unit: TempUnit; ready: boolean;
  allProfiles: HealthProfile[]; profiles: HealthProfile[]; active: HealthProfile | null; setActive: (id: string) => void;
  roles: Record<string, Role>; sharedBy: Record<string, string>; incoming: Invitation[]; email: string; canWriteActive: boolean;
  baseState: { isFetching: boolean; isError: boolean; dataUpdatedAt: number };
  outbox: Pending[]; retryOutbox: () => Promise<void>; discardPending: (id: string) => void; queue: (p: Pending) => void;
};
const AppData = createContext<Ctx | null>(null);
export const useAppData = () => { const c = useContext(AppData); if (!c) throw new Error('useAppData outside provider'); return c; };

async function fetchBase(): Promise<Base> {
  const sb = getSupabase();
  const { data: { session } } = await sb.auth.getSession();
  const id = session?.user.id;
  const email = (session?.user.email ?? '').toLowerCase();
  if (!id) throw new Error('Signed out');
  const [a, p, pa, wa, inv] = await Promise.all([
    sb.from('accounts').select('username,temperature_unit').eq('id', id).maybeSingle(),
    sb.from('health_profiles').select('*').order('created_at'),
    sb.from('profile_access').select('*').eq('user_id', id),
    sb.from('workspace_access').select('*').eq('user_id', id),
    sb.from('profile_invitations').select('*').eq('status', 'pending').eq('email', email).order('created_at', { ascending: false }),
  ]);
  const failed = a.error ?? p.error ?? pa.error ?? wa.error ?? inv.error;
  if (failed) throw failed;
  const profiles = (p.data ?? []).map(profileFromRow);
  const mine: AccessEntry[] = [...(pa.data ?? []).map(profileAccessFromRow), ...(wa.data ?? []).map(workspaceAccessFromRow)];
  const sharedBy: Record<string, string> = {};
  for (const pr of profiles) {
    const e = mine.find((x) => (x.kind === 'profile' ? x.profileId === pr.id : x.ownerId === pr.ownerId));
    if (e?.sharedByName) sharedBy[pr.id] = e.sharedByName;
  }
  return {
    username: a.data?.username ?? '', unit: a.data?.temperature_unit === 'F' ? 'F' : 'C', profiles, roles: rolesFor(id, profiles, mine), sharedBy,
    incoming: (inv.data ?? []).map(invitationFromRow), email,
  };
}

export async function fetchReadings(pid: string): Promise<Reading[]> {
  const { data, error } = await getSupabase().from('readings').select('*').eq('profile_id', pid).order('recorded_at', { ascending: false }).limit(1000);
  if (error) throw error;
  return (data ?? []).map(readingFromRow);
}

export function DataProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const { client, persister } = useMemo(() => {
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: MAX_AGE, staleTime: 20_000, retry: false, networkMode: 'always', refetchOnWindowFocus: true } } });
    const persister = createAsyncStoragePersister({ storage: { getItem: (k) => get<string>(k), setItem: (k, v) => set(k, v), removeItem: (k) => del(k) }, key: CACHE_PREFIX + uid, throttleTime: 800 });
    return { client, persister };
  }, [uid]);
  return (
    <PersistQueryClientProvider client={client} persistOptions={{ persister, maxAge: MAX_AGE, buster: 'v1', dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' } }}>
      <Inner uid={uid}>{children}</Inner>
    </PersistQueryClientProvider>
  );
}

function Inner({ uid, children }: { uid: string; children: ReactNode }) {
  const qc = useQueryClient();
  // Always re-check who you are and what you can see when the app opens; the saved copy is only shown while that happens.
  const base = useQuery({ queryKey: ['base'], queryFn: fetchBase, refetchOnMount: 'always' });
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', []);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [outbox, setOutbox] = useState<Pending[]>([]);
  useEffect(() => { try { setActiveId(localStorage.getItem(`trivitha-active:${uid}`)); } catch {} setOutbox(loadOutbox(uid)); }, [uid]);

  const allProfiles = base.data?.profiles ?? [];
  const profiles = useMemo(() => allProfiles.filter((p) => !p.archivedAt), [allProfiles]);
  const active = profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;
  const setActive = useCallback((id: string) => { setActiveId(id); try { localStorage.setItem(`trivitha-active:${uid}`, id); } catch {} }, [uid]);

  const outboxRef = useRef(outbox); outboxRef.current = outbox;
  const update = useCallback((list: Pending[]) => { outboxRef.current = list; setOutbox(list); saveOutbox(uid, list); }, [uid]);
  const queue = useCallback((p: Pending) => update([...outboxRef.current, p]), [update]);
  const discardPending = useCallback((id: string) => update(outboxRef.current.filter((p) => p.id !== id)), [update]);
  const retryOutbox = useCallback(async () => {
    for (const p of [...outboxRef.current]) {
      const { row, error } = await insertReading(p.profileId, p.values, p.id);
      if (row || error?.code === '23505') { // saved now, or an earlier try had already reached the server
        discardPending(p.id);
        qc.invalidateQueries({ queryKey: readingsKey(p.profileId) });
      } else if (isNetworkError(error)) break;
    }
  }, [discardPending, qc]);
  useEffect(() => {
    if (!outbox.length) return;
    const t = setInterval(retryOutbox, 30_000);
    window.addEventListener('online', retryOutbox);
    retryOutbox();
    return () => { clearInterval(t); window.removeEventListener('online', retryOutbox); };
  }, [outbox.length > 0, retryOutbox]); // eslint-disable-line react-hooks/exhaustive-deps

  const value: Ctx = {
    roles: base.data?.roles ?? {}, sharedBy: base.data?.sharedBy ?? {}, incoming: base.data?.incoming ?? [], email: base.data?.email ?? '',
    canWriteActive: canWrite(active ? base.data?.roles[active.id] : null),
    uid, tz, username: base.data?.username ?? '', unit: base.data?.unit ?? 'C', ready: base.data !== undefined, allProfiles, profiles, active, setActive,
    baseState: { isFetching: base.isFetching, isError: base.isError, dataUpdatedAt: base.dataUpdatedAt }, outbox, retryOutbox, discardPending, queue,
  };
  return <AppData.Provider value={value}>{children}</AppData.Provider>;
}

/** The active profile's readings: from this device instantly, refreshed in the background. */
export function useReadings() {
  const { active } = useAppData();
  const q = useQuery({ queryKey: readingsKey(active?.id), queryFn: () => fetchReadings(active!.id), enabled: !!active, staleTime: 15_000 });
  return { rows: q.data ?? [], q };
}

// ---------- Saving ----------
async function insertReading(profileId: string, values: ReadingValues, id: string) {
  const { data, error } = await getSupabase().from('readings').insert({ id, profile_id: profileId, ...readingToRow(values) }).select().single();
  return { row: data ? readingFromRow(data) : null, error };
}
const putReading = (qc: QC, r: Reading) => qc.setQueryData<Reading[]>(readingsKey(r.profileId), (old) => [r, ...(old ?? []).filter((x) => x.id !== r.id)].sort((a, b) => +new Date(b.recordedAt) - +new Date(a.recordedAt)));

export function useActions() {
  const qc = useQueryClient();
  const { uid, queue } = useAppData();
  const setBase = (fn: (b: Base) => Base) => qc.setQueryData<Base>(['base'], (old) => (old ? fn(old) : old));
  return {
    async saveReading(profileId: string, values: ReadingValues, editId?: string): Promise<{ status: 'saved' | 'queued' | 'error'; message?: string }> {
      if (editId) {
        const { data, error } = await getSupabase().from('readings').update(readingToRow(values)).eq('id', editId).select().single();
        if (error || !data) return { status: 'error', message: isNetworkError(error) ? 'You appear to be offline. Editing needs a connection, so your changes were not saved.' : 'Could not save. Your entries are kept, so please try again.' };
        putReading(qc, readingFromRow(data));
        return { status: 'saved' };
      }
      const id = crypto.randomUUID(); // the same id on every retry, so a retry can never create a duplicate
      if (!navigator.onLine) { queue({ id, profileId, values, queuedAt: Date.now() }); return { status: 'queued' }; }
      const { row, error } = await insertReading(profileId, values, id);
      if (row) { putReading(qc, row); return { status: 'saved' }; }
      if (isNetworkError(error)) { queue({ id, profileId, values, queuedAt: Date.now() }); return { status: 'queued' }; }
      return { status: 'error', message: 'Could not save. Your entries are kept, so please try again.' };
    },
    async deleteReading(r: Reading) {
      const { error } = await getSupabase().from('readings').delete().eq('id', r.id);
      if (!error) qc.setQueryData<Reading[]>(readingsKey(r.profileId), (old) => (old ?? []).filter((x) => x.id !== r.id));
      return !error;
    },
    async setUnit(unit: TempUnit) {
      const { error } = await getSupabase().from('accounts').update({ temperature_unit: unit }).eq('id', uid);
      if (!error) setBase((b) => ({ ...b, unit }));
      return !error;
    },
    async saveProfile(input: ProfileInput, id?: string) {
      const row = profileToRow(input);
      const q = id ? getSupabase().from('health_profiles').update(row).eq('id', id) : getSupabase().from('health_profiles').insert({ ...row, owner_id: uid });
      const { data, error } = await q.select().single();
      if (error || !data) return false;
      const p = profileFromRow(data);
      setBase((b) => ({ ...b, profiles: id ? b.profiles.map((x) => (x.id === id ? p : x)) : [...b.profiles, p] }));
      return true;
    },
    async setArchived(id: string, archived: boolean) {
      const at = archived ? new Date().toISOString() : null;
      const { error } = await getSupabase().from('health_profiles').update({ archived_at: at }).eq('id', id);
      if (!error) setBase((b) => ({ ...b, profiles: b.profiles.map((x) => (x.id === id ? { ...x, archivedAt: at } : x)) }));
      return !error;
    },
    async deleteProfile(id: string) {
      const { error } = await getSupabase().from('health_profiles').delete().eq('id', id);
      if (!error) { setBase((b) => ({ ...b, profiles: b.profiles.filter((x) => x.id !== id) })); qc.removeQueries({ queryKey: readingsKey(id) }); }
      return !error;
    },
    async signOut() {
      const { error } = await getSupabase().auth.signOut();
      // Offline, the server cannot be told. Still end the session on this device by removing its cookies.
      if (error) document.cookie.split('; ').map((c) => c.split('=')[0]).filter((n) => n.startsWith('sb-') && n.includes('auth-token')).forEach((n) => { document.cookie = `${n}=; path=/; max-age=0`; });
      qc.clear();
      await wipeLocalData();
    },
    async clearLocal() { qc.clear(); await wipeLocalData({ keepOutbox: true }); await qc.invalidateQueries(); },
  };
}

// ---------- Sharing ----------
export type Sharing = { sent: Invitation[]; owned: AccessEntry[]; mine: AccessEntry[] };
async function fetchSharing(uid: string): Promise<Sharing> {
  const sb = getSupabase();
  const [pa, wa, inv] = await Promise.all([
    sb.from('profile_access').select('*'),
    sb.from('workspace_access').select('*'),
    sb.from('profile_invitations').select('*').eq('owner_id', uid).eq('status', 'pending').order('created_at', { ascending: false }),
  ]);
  const failed = pa.error ?? wa.error ?? inv.error;
  if (failed) throw failed;
  const all = [...(pa.data ?? []).map(profileAccessFromRow), ...(wa.data ?? []).map(workspaceAccessFromRow)];
  return { sent: (inv.data ?? []).map(invitationFromRow), owned: all.filter((a) => a.userId !== uid), mine: all.filter((a) => a.userId === uid) };
}
export function useSharing() {
  const { uid } = useAppData();
  return useQuery({ queryKey: ['sharing'], queryFn: () => fetchSharing(uid), refetchOnMount: 'always' }); // opening the page always checks for changes made by others
}

const sharingError = (e: { code?: string; message?: string }) =>
  ['22023', '42501', 'P0002'].includes(e.code ?? '') ? (e.message ?? 'That did not work') : isNetworkError(e) ? 'You appear to be offline. Sharing needs a connection.' : 'Something went wrong. Please try again.';

export function useSharingActions() {
  const qc = useQueryClient();
  const done = (alsoBase = false) => { qc.invalidateQueries({ queryKey: ['sharing'] }); if (alsoBase) qc.invalidateQueries({ queryKey: ['base'] }); };
  const sb = () => getSupabase();
  type R = { ok: true } | { ok: false; message: string };
  const wrap = async (p: PromiseLike<{ error: { code?: string; message?: string } | null }>, alsoBase = false): Promise<R> => {
    const { error } = await p;
    if (error) return { ok: false, message: sharingError(error) };
    done(alsoBase);
    return { ok: true };
  };
  return {
    invite: (profileId: string | null, email: string, role: ShareRole) => wrap(sb().rpc('invite_to_profile', { p_profile: profileId, p_email: email, p_role: role })),
    revokeInvitation: (id: string) => wrap(sb().from('profile_invitations').update({ status: 'revoked' }).eq('id', id)),
    setRole: (a: AccessEntry, role: ShareRole) => wrap(a.kind === 'profile'
      ? sb().from('profile_access').update({ role }).eq('profile_id', a.profileId!).eq('user_id', a.userId)
      : sb().from('workspace_access').update({ role }).eq('owner_id', a.ownerId!).eq('user_id', a.userId)),
    removeAccess: (a: AccessEntry, leaving = false) => wrap(a.kind === 'profile'
      ? sb().from('profile_access').delete().eq('profile_id', a.profileId!).eq('user_id', a.userId)
      : sb().from('workspace_access').delete().eq('owner_id', a.ownerId!).eq('user_id', a.userId), leaving),
    respond: (id: string, accept: boolean) => wrap(sb().rpc(accept ? 'accept_invitation' : 'decline_invitation', { p_id: id }), true),
  };
}
