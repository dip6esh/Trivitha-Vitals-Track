import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { profileFromRow, type HealthProfile, type TempUnit } from '@trivitha/shared';
import { useSession } from './session';
import { supabase } from './supabase';

type Ctx = { profiles: HealthProfile[]; active: HealthProfile | null; setActive: (id: string) => void; unit: TempUnit; tz: string; reload: () => Promise<void> };
const ProfilesContext = createContext<Ctx>({ profiles: [], active: null, setActive: () => {}, unit: 'C', tz: 'UTC', reload: async () => {} });
export const useProfiles = () => useContext(ProfilesContext);

export function ProfilesProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const [profiles, setProfiles] = useState<HealthProfile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [unit, setUnit] = useState<TempUnit>('C');
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', []);

  const reload = useCallback(async () => {
    if (!session) return;
    const [p, a] = await Promise.all([
      supabase.from('health_profiles').select('*').is('archived_at', null).order('created_at'),
      supabase.from('accounts').select('temperature_unit').eq('id', session.user.id).maybeSingle(),
    ]);
    setProfiles((p.data ?? []).map(profileFromRow));
    setUnit(a.data?.temperature_unit === 'F' ? 'F' : 'C');
  }, [session]);

  useEffect(() => { AsyncStorage.getItem('activeProfile').then(setActiveId); }, []);
  useEffect(() => { reload(); }, [reload]);

  const active = profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;
  const setActive = (id: string) => { setActiveId(id); AsyncStorage.setItem('activeProfile', id); };
  return <ProfilesContext.Provider value={{ profiles, active, setActive, unit, tz, reload }}>{children}</ProfilesContext.Provider>;
}
