import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { readingFromRow, type Reading } from '@trivitha/shared';
import { readCache, writeCache } from '@/lib/cache';
import { useProfiles, type Status } from '@/lib/profiles';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** The active profile's readings: from this phone instantly, then refreshed. */
export function useReadings() {
  const { session } = useSession();
  const { active, reload, version } = useProfiles();
  const uid = session?.user.id;
  const [rows, setRows] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Status>({ updatedAt: 0, fetching: true, failed: false });

  useEffect(() => {
    let alive = true;
    setRows([]); setLoading(true);
    if (!uid || !active) { setLoading(!!uid && !active ? false : true); return; }
    readCache<Reading[]>(uid, `readings:${active.id}`).then((c) => { if (alive && c) { setRows(c.data); setLoading(false); setStatus((s) => ({ ...s, updatedAt: c.at })); } });
    return () => { alive = false; };
  }, [uid, active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    if (!uid || !active) { setLoading(false); return; }
    setStatus((s) => ({ ...s, fetching: true }));
    const { data, error } = await supabase.from('readings').select('*').eq('profile_id', active.id).order('recorded_at', { ascending: false }).limit(1000);
    setLoading(false);
    if (error) { setStatus((s) => ({ ...s, fetching: false, failed: true })); return; }
    const list = (data ?? []).map(readingFromRow);
    setRows(list);
    setStatus({ updatedAt: Date.now(), fetching: false, failed: false });
    writeCache(uid, `readings:${active.id}`, list);
  }, [uid, active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(useCallback(() => { reload(); load(); }, [load, reload, version]));
  return { rows, loading, reload: load, status };
}
