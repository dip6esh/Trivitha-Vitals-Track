import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { profileFromRow, type TempUnit } from '@trivitha/shared';
import { createClient } from '@/lib/supabase/server';

const validZone = (z?: string) => {
  try { if (z) { new Intl.DateTimeFormat('en', { timeZone: z }); return z; } } catch {}
  return 'UTC';
};

/** Everything a signed-in screen needs, fetched once per request. */
export const getContext = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims.sub;
  if (!uid) redirect('/login');
  const store = await cookies();
  const [account, profileRows] = await Promise.all([
    supabase.from('accounts').select('username,temperature_unit').eq('id', uid).maybeSingle(),
    supabase.from('health_profiles').select('*').is('archived_at', null).order('created_at'),
  ]);
  const profiles = (profileRows.data ?? []).map(profileFromRow);
  const active = profiles.find((p) => p.id === store.get('pid')?.value) ?? profiles[0] ?? null;
  return {
    supabase,
    uid,
    username: account.data?.username ?? '',
    unit: (account.data?.temperature_unit === 'F' ? 'F' : 'C') as TempUnit,
    profiles,
    active,
    tz: validZone(store.get('tz')?.value),
  };
});
