import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import Script from 'next/script';
import './tailwind.css';
import '../public/site.css';
import '../public/staff/styles.css';

// Use the configured origin or deployment host for absolute share-image URLs.
const shareHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN || (shareHost ? 'https://' + shareHost : 'http://localhost:3000')),
  title: 'KusinaFlow',
  description: 'QR ordering and restaurant operations for Filipino restaurants.',
  openGraph: {
    title: 'KusinaFlow',
    description: 'QR ordering and restaurant operations for Filipino restaurants.',
    siteName: 'KusinaFlow',
    locale: 'en_PH',
    type: 'website'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KusinaFlow',
    description: 'QR ordering and restaurant operations for Filipino restaurants.'
  },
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
