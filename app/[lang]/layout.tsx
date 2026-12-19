import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Provider } from '@/components/provider';
import { fontClasses } from '@/lib/fonts';
import { isLang, langTag, languages } from '@/lib/i18n';
import { baseOptions } from '@/lib/layout.shared';
import { messages } from '@/lib/messages';
import { source } from '@/lib/source';
import '../global.css';

export function generateStaticParams() {
  return languages.map((lang) => ({ lang }));
}

export async function generateMetadata(props: LayoutProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await props.params;
  const site = messages[isLang(lang) ? lang : 'en'].site;
  return {
    title: { template: `%s · ${site.title}`, default: site.title },
    description: site.description,
    metadataBase: new URL('https://docs.nortif.com'),
    alternates: { languages: Object.fromEntries(languages.map((l) => [langTag(l), `/${l}`])) },
  };
}

/** Root layout per language: <html lang>, the UI strings and the page tree of that language. */
export default async function Layout(props: LayoutProps<'/[lang]'>) {
  const { lang } = await props.params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={langTag(lang)} className={fontClasses} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider lang={lang}>
          <DocsLayout tree={source.getPageTree(lang)} {...baseOptions(lang)}>
            {props.children}
          </DocsLayout>
        </Provider>
      </body>
    </html>
  );
}
