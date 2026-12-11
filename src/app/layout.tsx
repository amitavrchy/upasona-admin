import type { Metadata } from 'next';
import { Hind_Siliguri, Noto_Sans_Devanagari } from 'next/font/google';
import { Providers } from '@/components/providers';
import './globals.css';

const hind = Hind_Siliguri({ subsets: ['bengali', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-hind', display: 'swap' });
const deva = Noto_Sans_Devanagari({ subsets: ['devanagari', 'latin'], weight: ['400', '500', '600'], variable: '--font-noto-deva', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Upasona console', template: '%s | Upasona console' },
  description: 'Content, schedules and community moderation for Upasona.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${hind.variable} ${deva.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
