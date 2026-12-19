import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { readingFromRow, type Reading } from '@trivitha/shared';
import { useProfiles } from '@/lib/profiles';
import { supabase } from '@/lib/supabase';

export function useReadings() {
  const { active, reload } = useProfiles();
  const [rows, setRows] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!active) { setRows([]); setLoading(false); return; }
    const { data } = await supabase.from('readings').select('*').eq('profile_id', active.id).order('recorded_at', { ascending: false }).limit(1000);
    setRows((data ?? []).map(readingFromRow));
    setLoading(false);
  }, [active]);
  useFocusEffect(useCallback(() => { reload(); load(); }, [load, reload]));
  return { rows, loading, reload: load };
}
