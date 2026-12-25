import { z } from 'zod';

export const RELATIONSHIPS = ['Self', 'Mother', 'Father', 'Spouse', 'Child', 'Other'] as const;
export const GENDERS = ['Male', 'Female', 'Other'] as const;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, 'Username: 3 to 24 characters, using only letters, numbers and underscores (no spaces, dots, dashes or @)');

export const registerSchema = z.object({
  username: usernameSchema,
  email: z.email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters'),
  fullName: z.string().trim().max(80).optional(),
});

export const isEmail = (v: string) => v.includes('@');

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username'),
  password: z.string().min(1, 'Enter your password'),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter a name').max(80),
  dateOfBirth: z.iso.date('Enter a date as YYYY-MM-DD').refine((d) => d <= new Date().toISOString().slice(0, 10), 'Date of birth cannot be in the future'),
  gender: z.enum(GENDERS),
  relationship: z.enum(RELATIONSHIPS),
  heightCm: z.number().positive().max(299.9).nullable(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export type HealthProfile = ProfileInput & {
  id: string;
  ownerId: string;
  photoPath: string | null;
  archivedAt: string | null;
  createdAt: string;
};

type ProfileRow = {
  id: string; owner_id: string; full_name: string; date_of_birth: string; gender: string; relationship: string;
  height_cm: number | string | null; photo_path: string | null; archived_at: string | null; created_at: string;
};

export const profileFromRow = (r: ProfileRow): HealthProfile => ({
  id: r.id,
  ownerId: r.owner_id,
  fullName: r.full_name,
  dateOfBirth: r.date_of_birth,
  gender: r.gender as HealthProfile['gender'],
  relationship: r.relationship as HealthProfile['relationship'],
  heightCm: r.height_cm == null ? null : Number(r.height_cm),
  photoPath: r.photo_path,
  archivedAt: r.archived_at,
  createdAt: r.created_at,
});

export const profileToRow = (p: ProfileInput) => ({
  full_name: p.fullName,
  date_of_birth: p.dateOfBirth,
  gender: p.gender,
  relationship: p.relationship,
  height_cm: p.heightCm,
});

export function ageFromDob(dob: string, now = new Date()): number {
  const d = new Date(dob);
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
  return Math.max(age, 0);
}

export const initialOf = (name: string) => (name.trim()[0] ?? '?').toUpperCase();

// Turns a failed call to the login-with-username function into a message people can act on.
export async function explainLoginError(error: unknown): Promise<string> {
  const res = (error as { context?: Response } | null)?.context;
  if (res && typeof res.json === 'function') {
    const body = await res.json().catch(() => null);
    if (body?.error === 'Invalid login details') return 'Invalid login details';
  }
  return 'Username login is unavailable right now. Log in with your email instead.';
}
export * from './readings';
export * from './trends';
export * from './xlsx';
export * from './report';
export * from './sharing';
