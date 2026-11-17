import { defineI18n } from 'fumadocs-core/i18n';

export const languages = ['en', 'es', 'de', 'fr'] as const;
export type Lang = (typeof languages)[number];

/**
 * Every language has a URL prefix (/en, /es, /de, /fr); the bare / picks one in the browser.
 * No fallback: a page exists in all four languages or the build fails (scripts/check-i18n.mjs).
 */
export const i18n = defineI18n<Lang>({
  languages: [...languages],
  defaultLanguage: 'en',
  hideLocale: 'never',
  parser: 'dot',
  fallbackLanguage: null,
});

export const isLang = (v: string): v is Lang => (languages as readonly string[]).includes(v);
