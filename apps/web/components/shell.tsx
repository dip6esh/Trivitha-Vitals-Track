'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { DataProvider, useActions, useAppData, useUid } from '@/lib/data';
import { dateTimeLabel } from '@trivitha/shared';
import { ProfilePicker } from './client-bits';
import { Icon } from './icons';
import { Logo } from './logo';
import { NavLinks } from './nav-links';
import { ThemeToggle } from './theme-toggle';

export function Skeleton() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading">
      <div className="skel" style={{ width: 180, height: 34 }} />
      <div className="grid"><div className="skel" style={{ height: 120 }} /><div className="skel" style={{ height: 120 }} /></div>
    </div>
  );
}

/** "Updated 2:14 pm", "Updating…" or "Offline. Showing data from 2:14 pm", so old data is never mistaken for new. */
export function Freshness({ q }: { q: { isFetching: boolean; isError: boolean; dataUpdatedAt: number } }) {
  const { tz } = useAppData();
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  if (!q.dataUpdatedAt) return q.isError ? <span className="fresh warn">Could not load. Check your connection.</span> : null;
  const when = dateTimeLabel(new Date(q.dataUpdatedAt).toISOString(), tz);
  if (q.isError || !online) return <span className="fresh warn" role="status">Offline. Showing data from {when}</span>;
  return <span className="fresh" role="status">{q.isFetching ? 'Updating…' : `Updated ${when}`}</span>;
}

function InviteBanner() {
  const { incoming } = useAppData();
  if (!incoming.length) return null;
  return (
    <div className="card banner info" role="status">
      <b>{incoming.length === 1 ? `${incoming[0].invitedByName} invited you to ${incoming[0].profileName ?? 'all their profiles'}` : `You have ${incoming.length} invitations`}</b>
      <div className="row"><Link className="btn primary" href="/sharing">Review invitation{incoming.length > 1 ? 's' : ''}</Link></div>
    </div>
  );
}

function OutboxBanner() {
  const { outbox, retryOutbox, discardPending, active } = useAppData();
  const [busy, setBusy] = useState(false);
  if (!outbox.length) return null;
  return (
    <div className="card banner" role="alert">
      <b>{outbox.length === 1 ? '1 reading is not saved yet' : `${outbox.length} readings are not saved yet`}</b>
      <span className="muted">They are kept on this device and will be sent automatically when you are back online.</span>
      <div className="row">
        <button disabled={busy} onClick={async () => { setBusy(true); await retryOutbox(); setBusy(false); }}>{busy ? 'Sending…' : 'Send now'}</button>
        {outbox.length === 1 && <button className="quiet" onClick={() => discardPending(outbox[0].id)}>Discard</button>}
      </div>
      {active && outbox.length > 1 && <span className="muted">Open History to review them.</span>}
    </div>
  );
}

function LogOut() {
  const { outbox } = useAppData();
  const { signOut } = useActions();
  const [sure, setSure] = useState(false);
  async function go() { await signOut(); window.location.assign('/login'); } // a full reload also clears everything held in memory
  if (sure) return <span className="row"><span className="muted">{outbox.length} unsent. Log out anyway?</span><button className="danger" onClick={go}>Log out</button><button className="quiet" onClick={() => setSure(false)}>Cancel</button></span>;
  return <button className="quiet" onClick={() => (outbox.length ? setSure(true) : go())}>Log out</button>;
}

function Header() {
  const { username, profiles, active, canWriteActive } = useAppData();
  return (
    <header>
      <span className="hlogo"><Logo /></span>
      {active && (
        <span className="hpick">
          <ProfilePicker profiles={profiles} activeId={active.id} />
          {canWriteActive && <Link className="btn primary" href="/add"><Icon name="plus" />Add reading</Link>}
        </span>
      )}
      <span className="muted">{username}</span>
      <ThemeToggle />
      <LogOut />
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const uid = useUid();
  useEffect(() => { if (uid === null) router.replace('/login'); }, [uid, router]);
  return (
    <div className="shell">
      <nav aria-label="Main"><Logo /><NavLinks /></nav>
      {uid ? (
        <DataProvider uid={uid}>
          <Header />
          <main><InviteBanner /><OutboxBanner />{children}</main>
        </DataProvider>
      ) : (
        <><header><span className="hlogo"><Logo /></span></header><main><Skeleton /></main></>
      )}
    </div>
  );
}
