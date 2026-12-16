import type { Metadata } from 'next';
import { Anek_Bangla, Cormorant_Garamond, Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { Toaster } from '@/components/ui/toast';
import { SITE_URL } from '@/lib/seo';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  display: 'swap',
  variable: '--font-cormorant',
});

/** Only for the taka sign (৳), which the other two lack. */
const taka = Anek_Bangla({
  subsets: ['bengali'],
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  variable: '--font-taka',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: process.env.NEXT_PUBLIC_DEFAULT_STORE_NAME ?? 'VELORA',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${cormorant.variable} ${taka.variable}`}>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
