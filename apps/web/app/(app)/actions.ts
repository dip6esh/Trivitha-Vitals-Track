'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { parseReadingForm, readingToRow } from '@trivitha/shared';
import { getContext } from '@/lib/context';

export async function selectProfile(id: string) {
  (await cookies()).set('pid', id, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}

export async function saveReading(fd: FormData): Promise<{ error?: string }> {
  const { supabase, unit } = await getContext();
  const get = (k: string) => (fd.get(k) as string | null) ?? '';
  const parsed = parseReadingForm(
    { systolic: get('systolic'), diastolic: get('diastolic'), sugar: get('sugar'), sugarContext: get('sugarContext'), spo2: get('spo2'), pulse: get('pulse'), temperature: get('temperature'), weight: get('weight'), note: get('note'), recordedAt: get('recordedAt') },
    unit,
  );
  if (!parsed.ok) return { error: parsed.error };
  const row = readingToRow(parsed.data);
  const id = get('id');
  const { error } = id
    ? await supabase.from('readings').update(row).eq('id', id)
    : await supabase.from('readings').insert({ ...row, profile_id: get('profileId') });
  if (error) return { error: 'Could not save. Your entries are kept, so please try again.' };
  revalidatePath('/', 'layout');
  return {};
}

export async function deleteReading(id: string) {
  const { supabase } = await getContext();
  await supabase.from('readings').delete().eq('id', id);
  revalidatePath('/', 'layout');
}

export async function setUnit(fd: FormData) {
  const { supabase, uid } = await getContext();
  const unit = fd.get('unit') === 'F' ? 'F' : 'C';
  await supabase.from('accounts').update({ temperature_unit: unit }).eq('id', uid);
  revalidatePath('/', 'layout');
}
