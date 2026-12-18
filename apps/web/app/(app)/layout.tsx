import { redirect } from 'next/navigation';
import { Logo } from '@/components/logo';
import { NavLinks } from '@/components/nav-links';
import { createClient } from '@/lib/supabase/server';

async function signOut() {
  'use server';
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect('/login');
  const { data: account } = await supabase.from('accounts').select('username').eq('id', data.claims.sub).maybeSingle();

  return (
    <div className="shell">
      <nav aria-label="Main">
        <Logo />
        <NavLinks />
      </nav>
      <header>
        <span className="muted">{account?.username}</span>
        <form action={signOut}><button className="quiet">Log out</button></form>
      </header>
      <main>{children}</main>
    </div>
  );
}
