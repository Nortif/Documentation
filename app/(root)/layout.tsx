import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fontClasses } from '@/lib/fonts';
import { messages } from '@/lib/messages';
import '../global.css';

export const metadata: Metadata = {
  title: messages.en.site.title,
  description: messages.en.site.description,
  robots: { index: false },
};

/** Root layout of the bare / (language picker only); every documentation page is under /<lang>. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontClasses} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
