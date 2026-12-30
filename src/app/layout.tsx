import type { Metadata, Viewport } from 'next';
import {
  Instrument_Serif,
  JetBrains_Mono,
  Outfit,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import { assetUrl } from '@/lib/assets';
import './globals.css';

const fontSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const fontDisplay = Outfit({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const fontEditorial = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['italic'],
  variable: '--font-editorial',
  display: 'swap',
});

const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://huangyingting.github.io';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Gym for Free · 3D Studio, 684-Clip Form Lab, Splits & Macros',
  description:
    'Dual 3D studio figures, a 684-clip Form Lab with mistake breakdowns, 12 curated splits, a 12-week adaptive builder, live macros, and a workout log. Free, with no account.',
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
    title: 'Gym for Free · 3D Studio, 684-Clip Form Lab, Splits & Macros',
    description:
      'Dual 3D studio figures, a 684-clip Form Lab with mistake breakdowns, 12 curated splits, a 12-week adaptive builder, live macros, and a workout log. Free, with no account.',
    images: [{ url: assetUrl('og.png'), width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gym for Free · 3D Studio, 684-Clip Form Lab, Splits & Macros',
    description:
      'Dual 3D studio figures, a 684-clip Form Lab with mistake breakdowns, 12 curated splits, a 12-week adaptive builder, live macros, and a workout log. Free, with no account.',
    images: [assetUrl('og.png')],
  },
};

export const viewport: Viewport = {
  themeColor: '#07080d',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const FONT_CSS = `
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
    <html
      lang="en"
      className={`${fontSans.variable} ${fontDisplay.variable} ${fontEditorial.variable} ${fontMono.variable}`}
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: FONT_CSS }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
