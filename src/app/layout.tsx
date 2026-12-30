import type { Metadata, Viewport } from 'next';
import { assetUrl } from '@/lib/assets';
import './globals.css';

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://huangyingting.github.io';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Gym for Free: strength training, muscle by muscle',
  description:
    '79 exercises on a 3D figure, a 12-week strength plan for your schedule and a training log. Free, with no account.',
  manifest: assetUrl('app.webmanifest'),
  icons: {
    icon: [
      { url: assetUrl('icon.svg'), type: 'image/svg+xml' },
      { url: assetUrl('icon-192.png'), sizes: '192x192', type: 'image/png' },
    ],
    apple: assetUrl('icon.png'),
  },
  openGraph: {
    type: 'website',
    title: 'Gym for Free: strength training, muscle by muscle',
    description:
      '79 exercises on a 3D figure, a 12-week strength plan for your schedule and a training log. Free, with no account.',
    images: [{ url: assetUrl('og.png'), width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gym for Free: strength training, muscle by muscle',
    description:
      '79 exercises on a 3D figure, a 12-week strength plan for your schedule and a training log. Free, with no account.',
    images: [assetUrl('og.png')],
  },
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const FONT_CSS = `
@font-face {
  font-family: A;
  src: url('${assetUrl('f/a.woff2')}') format('woff2');
  font-weight: 100 900;
  font-display: swap;
}
@font-face {
  font-family: N;
  src: url('${assetUrl('f/n.woff2')}') format('woff2');
  font-weight: 500;
  font-display: swap;
}
@font-face {
  font-family: N;
  src: url('${assetUrl('f/nb.woff2')}') format('woff2');
  font-weight: 600;
  font-display: swap;
}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          rel="preload"
          href={assetUrl('f/a.woff2')}
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <style dangerouslySetInnerHTML={{ __html: FONT_CSS }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
