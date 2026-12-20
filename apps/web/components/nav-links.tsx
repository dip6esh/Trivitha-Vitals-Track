'use client';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/', label: 'Home', path: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z' },
  { href: '/people', label: 'People', path: 'M9 11a4 4 0 100-8 4 4 0 000 8zm-7 10c0-4 3-7 7-7s7 3 7 7M16 4a4 4 0 010 7m2 3c3 1 4 4 4 7' },
  { href: '/add', label: 'Add', path: 'M12 5v14M5 12h14' },
  { href: '/history', label: 'History', path: 'M12 7v5l3 2M3 12a9 9 0 109-9 9 9 0 00-8 5M3 3v5h5' },
  { href: '/reports', label: 'Reports', path: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7' },
  { href: '/analytics', label: 'Analytics', path: 'M4 20V4M4 20h16M7 15l4-5 3 3 5-7', wide: true },
  { href: '/sharing', label: 'Family sharing', path: 'M8 12l8-5M8 12l8 5M5 15a3 3 0 100-6 3 3 0 000 6zm14-7a3 3 0 100-6 3 3 0 000 6zm0 14a3 3 0 100-6 3 3 0 000 6z', wide: true },
  { href: '/reminders', label: 'Reminders', path: 'M6 17V10a6 6 0 0112 0v7l2 1H4zM10 21h4', wide: true },
  { href: '/settings', label: 'Settings', path: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6', wide: true },
];

function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="pending" aria-hidden="true" /> : null;
}

export function NavLinks() {
  const pathname = usePathname();
  return (
    <>
      {ITEMS.map((i) => {
        const on = i.href === '/' ? pathname === '/' : pathname.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={`${on ? 'on' : ''} ${i.wide ? 'wide' : ''} ${i.href === '/add' ? 'add' : ''}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={i.path} />
            </svg>
            {i.label}
            <Pending />
          </Link>
        );
      })}
    </>
  );
}
