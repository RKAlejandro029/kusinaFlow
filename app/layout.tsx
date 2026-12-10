import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import Script from 'next/script';
import './tailwind.css';
import '../public/site.css';
import '../public/staff/styles.css';

export const metadata: Metadata = {
  title: 'KusinaFlow',
  description: 'QR ordering and restaurant operations for Filipino restaurants.',
  icons: { icon: '/logo.svg', apple: '/app-icon-180.png' },
  appleWebApp: { capable: true, title: 'KusinaFlow', statusBarStyle: 'default' }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#fffaf4'
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning>
    <body>{children}<Script src="/theme.js" strategy="beforeInteractive" /><Script src="/app.js" type="module" strategy="afterInteractive" /></body>
  </html>;
}
