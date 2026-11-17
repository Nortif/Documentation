import type { Metadata } from 'next';
import { THEME_SCRIPT } from '@/components/language-picker';
import { fontClasses } from '@/lib/fonts';
import { languages } from '@/lib/i18n';
import { messages } from '@/lib/messages';
import './global.css';

export const metadata: Metadata = { title: messages.en.site.notFound, robots: { index: false } };

/** One 404 page for the whole site, in all four languages (a static host cannot tell the visitor's language). */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontClasses} suppressHydrationWarning>
      <body>
        <main className="nt-picker">
          <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
          {/* eslint-disable-next-line @next/next/no-img-element -- static export, small SVG */}
          <img className="nt-logo-light" src="/brand/logo-horizontal-on-light.svg" alt="Nortif" height={40} />
          {/* eslint-disable-next-line @next/next/no-img-element -- static export, small SVG */}
          <img className="nt-logo-dark" src="/brand/logo-horizontal-on-dark.svg" alt="Nortif" height={40} />
          <ul>
            {languages.map((l) => (
              <li key={l} lang={l}>
                <a href={`/${l}`}>{messages[l].site.notFound}</a>
                <span>{messages[l].site.notFoundText}</span>
              </li>
            ))}
          </ul>
        </main>
      </body>
    </html>
  );
}
