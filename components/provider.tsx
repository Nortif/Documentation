'use client';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { type ReactNode, useEffect } from 'react';
import SearchDialog from '@/components/search';
import { type Lang, languages } from '@/lib/i18n';
import { messages } from '@/lib/messages';

/** localStorage key read by the language picker on / (remembers the last language the visitor used). */
export const LANG_KEY = 'nortif-docs-lang';

export function Provider({ lang, children }: { lang: Lang; children: ReactNode }) {
  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // private mode or blocked storage: the browser languages decide next time
    }
  }, [lang]);
  return (
    <RootProvider
      search={{ SearchDialog }}
      i18n={{
        locale: lang,
        defaultLanguage: 'en',
        hideLocale: 'never',
        translations: messages[lang].ui,
        locales: languages.map((l) => ({ locale: l, name: messages[l].ui.displayName })),
      }}
    >
      {children}
    </RootProvider>
  );
}
