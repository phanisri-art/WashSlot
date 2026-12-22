'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/machines', label: 'Machines' },
  { href: '/bookings', label: 'Bookings' },
  { href: '/users', label: 'Users' },
  { href: '/analytics', label: 'Analytics' },
];

export function Sidebar({ name, onLogout }: { name: string; onLogout: () => void }) {
  const path = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand">WashSlot<span>Admin</span></div>
      <nav>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={path.startsWith(l.href) ? 'active' : ''}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="sidebar-foot">
        <div className="muted">{name}</div>
        <button className="btn btn-ghost" onClick={onLogout}>Log out</button>
      </div>
    </aside>
  );
}
