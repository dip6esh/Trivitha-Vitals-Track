'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { explainLoginError, isEmail, loginSchema } from '@trivitha/shared';
import { Logo } from '@/components/logo';
import { PasswordField } from '@/components/password-field';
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
    const { identifier, password } = parsed.data;
    if (isEmail(identifier)) {
      // Email login talks to Supabase directly and doesn't need the edge function.
      const { error } = await supabase.auth.signInWithPassword({ email: identifier, password });
      if (error) {
        setBusy(false);
        return setError(error.message === 'Email not confirmed' ? 'Confirm your email first, then log in' : 'Invalid login details');
      }
    } else {
      const { data, error } = await supabase.functions.invoke('login-with-username', { body: parsed.data });
      if (error || !data?.session) {
        setBusy(false);
        return setError(await explainLoginError(error));
      }
      await supabase.auth.setSession(data.session);
    }
    router.replace('/people');
    router.refresh();
  }

  return (
    <main className="auth">
      <form className="card stack" onSubmit={onSubmit}>
        <Logo />
        <h1>Health records, made simpler.</h1>
        <label>Email or username<input name="identifier" autoComplete="username" required /></label>
        <PasswordField label="Password" name="password" autoComplete="current-password" />
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="muted">New here? <Link href="/register">Create an account</Link></p>
      </form>
    </main>
  );
}
