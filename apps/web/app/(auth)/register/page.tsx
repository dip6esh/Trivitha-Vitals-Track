'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { registerSchema } from '@trivitha/shared';
import { Logo } from '@/components/logo';
import { PasswordField } from '@/components/password-field';
import { createClient } from '@/lib/supabase/browser';

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = registerSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError('');
    const { username, email, password, fullName } = parsed.data;
    const { data, error } = await createClient().auth.signUp({
      email,
      password,
      options: { data: { username, full_name: fullName ?? '' } },
    });
    setBusy(false);
    if (error) return setError(error.message.includes('Database error') ? 'That username is already taken' : error.message);
    if (data.session) {
      router.replace('/people');
      router.refresh();
    } else {
      setNotice('Check your email to confirm your account, then log in.');
    }
  }

  return (
    <main className="auth">
      <form className="card stack" onSubmit={onSubmit}>
        <Logo />
        <h1>Create your account</h1>
        <label>Full name (optional)<input name="fullName" autoComplete="name" /></label>
        <label>Username<input name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} required /><span className="muted">Letters, numbers and underscores, 3 to 24 characters. This is not your email.</span></label>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <PasswordField label="Password" name="password" autoComplete="new-password" minLength={8} />
        {error && <p role="alert" className="error">{error}</p>}
        {notice && <p role="status" className="ok">{notice}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <p className="muted">Already registered? <Link href="/login">Log in</Link></p>
      </form>
    </main>
  );
}
