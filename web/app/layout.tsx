import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'WashSlot Admin', description: 'Hostel laundry slot management' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
