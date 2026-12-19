'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { profileSchema, profileToRow } from '@trivitha/shared';
import { createClient } from '@/lib/supabase/server';

const back = (params: string) => redirect(`/people${params ? `?${params}` : ''}`);

export async function saveProfile(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  const height = String(formData.get('heightCm') ?? '').trim();
  const parsed = profileSchema.safeParse({
    fullName: formData.get('fullName'),
    dateOfBirth: formData.get('dateOfBirth'),
    gender: formData.get('gender'),
    relationship: formData.get('relationship'),
    heightCm: height === '' ? null : Number(height),
  });
  const mode = id ? `edit=${id}` : 'new=1';
  if (!parsed.success) return back(`${mode}&error=${encodeURIComponent(parsed.error.issues[0].message)}`);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims.sub;
  if (!uid) return redirect('/login');

  const row = profileToRow(parsed.data);
  const { error } = id
    ? await supabase.from('health_profiles').update(row).eq('id', id)
    : await supabase.from('health_profiles').insert({ ...row, owner_id: uid });
  if (error) return back(`${mode}&error=${encodeURIComponent('Could not save. Please try again.')}`);

  revalidatePath('/', 'layout');
  back('');
}

export async function setArchived(formData: FormData) {
  const supabase = await createClient();
  const archive = formData.get('archive') === '1';
  await supabase.from('health_profiles').update({ archived_at: archive ? new Date().toISOString() : null }).eq('id', String(formData.get('id')));
  revalidatePath('/', 'layout');
  back('');
}

export async function deleteProfile(formData: FormData) {
  const supabase = await createClient();
  await supabase.from('health_profiles').delete().eq('id', String(formData.get('id')));
  revalidatePath('/', 'layout');
  back('');
}
