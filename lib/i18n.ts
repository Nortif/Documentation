import { defineI18n } from 'fumadocs-core/i18n';

export const languages = ['en', 'es', 'de', 'fr', 'it', 'pt', 'ja'] as const;
export type Lang = (typeof languages)[number];

/** The BCP 47 tag of a language, for `lang` and `hreflang`: pt is European Portuguese. */
export const langTag = (lang: Lang): string => (lang === 'pt' ? 'pt-PT' : lang);

/**
 * Every language has a URL prefix (/en, /es, /de, /fr, /it, /pt, /ja); the bare / picks one in the browser.
 * No fallback: a page exists in all seven languages or the build fails (scripts/check-i18n.mjs).
 */
export const i18n = defineI18n<Lang>({
  languages: [...languages],
  defaultLanguage: 'en',
  hideLocale: 'never',
  parser: 'dot',
  fallbackLanguage: null,
});

export const isLang = (v: string): v is Lang => (languages as readonly string[]).includes(v);
