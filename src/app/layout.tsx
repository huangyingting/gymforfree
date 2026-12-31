import type { Metadata, Viewport } from 'next';
import {
  Instrument_Serif,
  JetBrains_Mono,
  Outfit,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import { assetUrl } from '@/lib/assets';
import { LanguageProvider } from '@/components/Language';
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
  title: 'GymForFree · 3D Form Studio, Live Workout & Daily Fuel',
  description:
    'Interactive 3D fitness web app: 4 switchable 3D models sharing all 684 motion-capture exercises with mistake comparisons, live workout logging, and synced daily macros.',
  manifest: assetUrl('app.webmanifest'),
  icons: {
    icon: [
      { url: assetUrl('icon.svg'), type: 'image/svg+xml' },
      { url: assetUrl('icon-192.png'), sizes: '192x192', type: 'image/png' },
    ],
    apple: assetUrl('icon.png'),
  },
};

export const viewport: Viewport = {
  themeColor: '#faf8f3',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const FONT_CSS = `
@font-face {
  font-family: GymSwitchSC;
  src: url('${assetUrl('f/switch-sc.woff2')}') format('woff2');
  font-weight: 600;
  font-display: swap;
}
@font-face {
  font-family: GymSansSC;
  src: url('${assetUrl('f/sans-sc.woff2')}') format('woff2');
  font-weight: 400 500;
  font-display: swap;
  unicode-range: U+3000-303F, U+4E00-9FFF, U+FF00-FFEF;
}
@font-face {
  font-family: GymSansSC;
  src: url('${assetUrl('f/sans-sc-bold.woff2')}') format('woff2');
  font-weight: 600 800;
  font-display: swap;
  unicode-range: U+3000-303F, U+4E00-9FFF, U+FF00-FFEF;
}
@font-face {
  font-family: GymSerifSC;
  src: url('${assetUrl('f/serif-sc-bold.woff2')}') format('woff2');
  font-weight: 700;
  font-display: swap;
  unicode-range: U+3000-303F, U+4E00-9FFF, U+FF00-FFEF;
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
    <html
      lang="en"
      className={`${fontSans.variable} ${fontDisplay.variable} ${fontEditorial.variable} ${fontMono.variable}`}
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: FONT_CSS }} />
      </head>
      <body><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
