import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { profileFromRow, readingFromRow, type TempUnit } from '@trivitha/shared';
import { createClient } from '@/lib/supabase/server';

const validZone = (z?: string) => {
  try { if (z) { new Intl.DateTimeFormat('en', { timeZone: z }); return z; } } catch {}
  return 'UTC';
};

/** Who is signed in, their profiles and settings. Fetched once per request. */
export const getContext = cache(async () => {
  const supabase = await createClient();
  // The proxy has already verified the sign-in and passes the user id on. Data access is still enforced by row-level security.
  let uid = (await headers()).get('x-uid');
  if (!uid) uid = (await supabase.auth.getClaims()).data?.claims.sub ?? null;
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

const getReadings = cache(async (profileId: string, limit: number) => {
  const supabase = await createClient();
  const { data } = await supabase.from('readings').select('*').eq('profile_id', profileId).order('recorded_at', { ascending: false }).limit(limit);
  return (data ?? []).map(readingFromRow);
});

/** The context plus the active profile's newest readings, using one round of waiting instead of two. */
export const getPageData = cache(async (limit: number) => {
  const pid = (await cookies()).get('pid')?.value;
  const early = pid ? getReadings(pid, limit) : null; // starts now, alongside the profile lookups
  const ctx = await getContext();
  const rows = !ctx.active ? [] : early && ctx.active.id === pid ? await early : await getReadings(ctx.active.id, limit);
  return { ...ctx, rows };
});
