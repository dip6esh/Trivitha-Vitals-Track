'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { loginSchema } from '@trivitha/shared';
import { Logo } from '@/components/logo';
import { createClient } from '@/lib/supabase/browser';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = loginSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError('');
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke('login-with-username', { body: parsed.data });
    if (error || !data?.session) {
      setBusy(false);
      return setError('Invalid login details');
    }
    await supabase.auth.setSession(data.session);
    router.replace('/people');
    router.refresh();
  }

  return (
    <main className="auth">
      <form className="card stack" onSubmit={onSubmit}>
        <Logo />
        <h1>Health records, made simpler.</h1>
        <label>Email or username<input name="identifier" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="muted">New here? <Link href="/register">Create an account</Link></p>
      </form>
    </main>
  );
}
