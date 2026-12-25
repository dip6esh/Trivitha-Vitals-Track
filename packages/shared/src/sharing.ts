import { z } from 'zod';
import type { HealthProfile } from './index';

export type Role = 'owner' | 'editor' | 'viewer';
export type ShareRole = 'editor' | 'viewer';
export const SHARE_ROLES: { value: ShareRole; label: string; help: string }[] = [
  { value: 'editor', label: 'Editor', help: 'Can add and edit readings' },
  { value: 'viewer', label: 'Viewer', help: 'Can view readings, history and reports' },
];
export const canWrite = (r: Role | null | undefined) => r === 'owner' || r === 'editor';

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  role: z.enum(['editor', 'viewer']),
  profileId: z.string().nullable(), // null means every profile
});

export type Invitation = {
  id: string; ownerId: string; profileId: string | null; email: string; role: ShareRole;
  invitedByName: string; profileName: string | null; createdAt: string;
};
type InvitationRow = {
  id: string; owner_id: string; profile_id: string | null; email: string; role: string;
  invited_by_name: string; profile_name: string | null; created_at: string;
};
export const invitationFromRow = (r: InvitationRow): Invitation => ({
  id: r.id, ownerId: r.owner_id, profileId: r.profile_id, email: r.email, role: r.role as ShareRole,
  invitedByName: r.invited_by_name, profileName: r.profile_name, createdAt: r.created_at,
});

/** One person's access: to a single profile, or to all of an owner's profiles. */
export type AccessEntry = {
  kind: 'profile' | 'workspace';
  profileId: string | null; ownerId: string | null; userId: string;
  role: ShareRole; email: string | null; sharedByName: string | null;
};

type ProfileAccessRow = { profile_id: string; user_id: string; role: string; email: string | null; shared_by_name: string | null };
type WorkspaceAccessRow = { owner_id: string; user_id: string; role: string; email: string | null; shared_by_name: string | null };
export const profileAccessFromRow = (r: ProfileAccessRow): AccessEntry => ({ kind: 'profile', profileId: r.profile_id, ownerId: null, userId: r.user_id, role: r.role as ShareRole, email: r.email, sharedByName: r.shared_by_name });
export const workspaceAccessFromRow = (r: WorkspaceAccessRow): AccessEntry => ({ kind: 'workspace', profileId: null, ownerId: r.owner_id, userId: r.user_id, role: r.role as ShareRole, email: r.email, sharedByName: r.shared_by_name });

/** The highest role the signed-in person holds on each profile they can see. */
export function rolesFor(uid: string, profiles: HealthProfile[], mine: AccessEntry[]): Record<string, Role> {
  const out: Record<string, Role> = {};
  for (const p of profiles) {
    if (p.ownerId === uid) { out[p.id] = 'owner'; continue; }
    const roles = mine.filter((a) => (a.kind === 'profile' ? a.profileId === p.id : a.ownerId === p.ownerId)).map((a) => a.role);
    out[p.id] = roles.includes('editor') ? 'editor' : 'viewer';
  }
  return out;
}
