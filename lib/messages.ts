import de from '@/messages/de.json';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import fr from '@/messages/fr.json';
import it from '@/messages/it.json';
import ja from '@/messages/ja.json';
import pt from '@/messages/pt.json';
import type { Lang } from './i18n';

/** UI strings per language: `site` for our own texts, `ui` for the Fumadocs interface. */
export type Messages = typeof en;
export const messages: Record<Lang, Messages> = { en, es, de, fr, it, pt, ja };
