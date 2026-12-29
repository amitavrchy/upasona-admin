import type { Metadata } from 'next';
import { Hind_Siliguri, Noto_Sans_Devanagari } from 'next/font/google';
import { Providers } from '@/components/providers';
import { PRODUCT } from '@/lib/brand';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

const hind = Hind_Siliguri({ subsets: ['bengali', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-hind', display: 'swap' });
const deva = Noto_Sans_Devanagari({ subsets: ['devanagari', 'latin'], weight: ['400', '500', '600'], variable: '--font-noto-deva', display: 'swap' });

export const metadata: Metadata = {
  title: { default: `${PRODUCT} Admin`, template: `%s | ${PRODUCT} Admin` },
  description: `Content, schedules and community moderation for ${PRODUCT}, by Bangladesh Agniveer.`,
  applicationName: `${PRODUCT} Admin`,
  openGraph: { type: 'website', siteName: `${PRODUCT} Admin`, title: `${PRODUCT} Admin`, description: `${PRODUCT} by Bangladesh Agniveer: the admin console.` },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="light" className={`${hind.variable} ${deva.variable}`} suppressHydrationWarning>
      <head>
        {/* Applies the saved or system theme before the first paint (no light flash in dark mode). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
