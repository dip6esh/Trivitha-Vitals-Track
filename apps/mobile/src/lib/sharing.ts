import {
  invitationFromRow, profileAccessFromRow, workspaceAccessFromRow, type AccessEntry, type Invitation, type ShareRole,
} from '@trivitha/shared';
import { isNetworkError } from './cache';
import { supabase } from './supabase';

export type Sharing = { sent: Invitation[]; owned: AccessEntry[]; mine: AccessEntry[] };
export type Result = { ok: true } | { ok: false; message: string };

export async function fetchSharing(uid: string): Promise<Sharing> {
  const [pa, wa, inv] = await Promise.all([
    supabase.from('profile_access').select('*'),
    supabase.from('workspace_access').select('*'),
    supabase.from('profile_invitations').select('*').eq('owner_id', uid).eq('status', 'pending').order('created_at', { ascending: false }),
  ]);
  const failed = pa.error ?? wa.error ?? inv.error;
  if (failed) throw failed;
  const all = [...(pa.data ?? []).map(profileAccessFromRow), ...(wa.data ?? []).map(workspaceAccessFromRow)];
  return { sent: (inv.data ?? []).map(invitationFromRow), owned: all.filter((a) => a.userId !== uid), mine: all.filter((a) => a.userId === uid) };
}

const message = (e: { code?: string; message?: string }) =>
  ['22023', '42501', 'P0002'].includes(e.code ?? '') ? (e.message ?? 'That did not work') : isNetworkError(e) ? 'You appear to be offline. Sharing needs a connection.' : 'Something went wrong. Please try again.';
const wrap = async (p: PromiseLike<{ error: { code?: string; message?: string } | null }>): Promise<Result> => {
  const { error } = await p;
  return error ? { ok: false, message: message(error) } : { ok: true };
};

export const invite = (profileId: string | null, email: string, role: ShareRole) => wrap(supabase.rpc('invite_to_profile', { p_profile: profileId, p_email: email, p_role: role }));
export const revokeInvitation = (id: string) => wrap(supabase.from('profile_invitations').update({ status: 'revoked' }).eq('id', id));
export const respond = (id: string, accept: boolean) => wrap(supabase.rpc(accept ? 'accept_invitation' : 'decline_invitation', { p_id: id }));
export const setRole = (a: AccessEntry, role: ShareRole) => wrap(a.kind === 'profile'
  ? supabase.from('profile_access').update({ role }).eq('profile_id', a.profileId!).eq('user_id', a.userId)
  : supabase.from('workspace_access').update({ role }).eq('owner_id', a.ownerId!).eq('user_id', a.userId));
export const removeAccess = (a: AccessEntry) => wrap(a.kind === 'profile'
  ? supabase.from('profile_access').delete().eq('profile_id', a.profileId!).eq('user_id', a.userId)
  : supabase.from('workspace_access').delete().eq('owner_id', a.ownerId!).eq('user_id', a.userId));
