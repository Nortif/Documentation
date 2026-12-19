import type { Metadata } from 'next';
import { THEME_SCRIPT } from '@/components/language-picker';
import { fontClasses } from '@/lib/fonts';
import { langTag, languages } from '@/lib/i18n';
import { messages } from '@/lib/messages';
import './global.css';

export const metadata: Metadata = { title: messages.en.site.notFound, robots: { index: false } };

/**
 * An address without a language (/drive, /drive/connections) opens its English page, English being the default
 * language. Cloudflare Pages does it with out/_redirects (scripts/redirects.mjs); this covers every other host
 * (next dev, `npm start`). A path that already starts with a language is a real 404.
 */
const ENGLISH_SCRIPT = `(function(){var p=location.pathname,s=p.split('/')[1];
if(s&&${JSON.stringify(languages)}.indexOf(s)<0)location.replace('/en'+p+location.search+location.hash)})();`;

/** One 404 page for the whole site, in all seven languages (a static host cannot tell the visitor's language). */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontClasses} suppressHydrationWarning>
      <body>
        <main className="nt-picker">
          <script dangerouslySetInnerHTML={{ __html: ENGLISH_SCRIPT + THEME_SCRIPT }} />
          {/* eslint-disable-next-line @next/next/no-img-element -- static export, small SVG */}
          <img className="nt-logo-light" src="/brand/logo-horizontal-on-light.svg" alt="Nortif" height={40} />
          {/* eslint-disable-next-line @next/next/no-img-element -- static export, small SVG */}
          <img className="nt-logo-dark" src="/brand/logo-horizontal-on-dark.svg" alt="Nortif" height={40} />
          <ul>
            {languages.map((l) => (
              <li key={l} lang={langTag(l)}>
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
