import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ActiveCookie, ProfilePicker, TzCookie } from '@/components/client-bits';
import { Icon } from '@/components/icons';
import { Logo } from '@/components/logo';
import { NavLinks } from '@/components/nav-links';
import { ThemeToggle } from '@/components/theme-toggle';
import { getContext } from '@/lib/context';
import { createClient } from '@/lib/supabase/server';

async function signOut() {
  'use server';
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const { username, profiles, active } = await getContext();
  return (
    <div className="shell">
      <TzCookie />
      <ActiveCookie id={active?.id ?? null} />
      <nav aria-label="Main">
        <Logo />
        <NavLinks />
      </nav>
      <header>
        <span className="hlogo"><Logo /></span>
        {active && (
          <span className="hpick">
            <ProfilePicker profiles={profiles} activeId={active.id} />
            <Link className="btn primary" href="/add"><Icon name="plus" />Add reading</Link>
          </span>
        )}
        <span className="muted">{username}</span>
        <ThemeToggle />
        <form action={signOut}><button className="quiet">Log out</button></form>
      </header>
      <main>{children}</main>
    </div>
  );
}
