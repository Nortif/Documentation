import { langTag, languages } from '@/lib/i18n';
import { messages } from '@/lib/messages';

/**
 * Chooses the language before anything renders: the last language used on this site, else the first
 * supported browser language, else English; then opens `/<lang><target>`. Runs inline so a static host
 * needs no server logic.
 */
const pick = (target: string) => `(function(){var L=${JSON.stringify(languages)},l;try{l=localStorage.getItem('nortif-docs-lang')}catch(e){}
if(L.indexOf(l)<0){l='en';var n=navigator.languages||[navigator.language||''];for(var i=0;i<n.length;i++){var c=String(n[i]).slice(0,2).toLowerCase();if(L.indexOf(c)>=0){l=c;break}}}
location.replace('/'+l+${JSON.stringify(target)}+(${JSON.stringify(target)}?'':location.search+location.hash))})();`;

/** Dark theme on pages without the docs layout: the docs' stored theme choice, else the system setting. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem('theme')}catch(e){}
if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')})();`;

/**
 * Shown only for the moment of the redirect, or without JavaScript: one link per language.
 * `target` is the path after the language (with an optional #fragment); empty for the start page.
 */
export function LanguagePicker({ target = '' }: { target?: string }) {
  return (
    <main className="nt-picker">
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + pick(target) }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, small SVG */}
      <img className="nt-logo-light" src="/brand/logo-horizontal-on-light.svg" alt="Nortif" height={40} />
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, small SVG */}
      <img className="nt-logo-dark" src="/brand/logo-horizontal-on-dark.svg" alt="Nortif" height={40} />
      <ul>
        {languages.map((l) => (
          <li key={l} lang={langTag(l)}>
            <a href={`/${l}${target}`}>{messages[l].ui.displayName}</a>
            <span>{messages[l].site.title}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
