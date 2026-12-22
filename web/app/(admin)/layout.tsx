'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { adminLogout, api, AuthedUser, getTokens, setTokens } from '@/lib/api';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthedUser | null>(null);

  useEffect(() => {
    if (!getTokens()) {
      router.replace('/login');
      return;
    }
    api<AuthedUser>('/auth/me')
      .then((u) => {
        if (u.role !== 'ADMIN') {
          setTokens(null);
          router.replace('/login');
        } else setUser(u);
      })
      .catch(() => {
        setTokens(null);
        router.replace('/login');
      });
  }, [router]);

  if (!user) return <div className="center muted">Loading...</div>;

  return (
    <div className="shell">
      <Sidebar
        name={user.name}
        onLogout={async () => {
          await adminLogout();
          router.replace('/login');
        }}
      />
      <main className="content">{children}</main>
    </div>
  );
}
