import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import type { Lang } from './i18n';
import { messages } from './messages';

/** Navigation shared by every page: the horizontal logo per theme, links to nortif.com and support; no repository links. */
export function baseOptions(lang: Lang): BaseLayoutProps {
  const site = messages[lang].site;
  return {
    nav: {
      url: `/${lang}`,
      title: (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- static export, small SVG */}
          <img className="nt-logo-light" src="/brand/logo-horizontal-on-light.svg" alt="" height={28} style={{ height: 28, width: 'auto' }} />
          {/* eslint-disable-next-line @next/next/no-img-element -- static export, small SVG */}
          <img className="nt-logo-dark" src="/brand/logo-horizontal-on-dark.svg" alt="" height={28} style={{ height: 28, width: 'auto' }} />
          <span className="font-medium text-fd-muted-foreground text-sm">{site.navLabel}</span>
          <span className="sr-only">{site.title}</span>
        </>
      ),
    },
    links: [
      { text: site.shop, url: 'https://nortif.com', external: true },
      { text: site.support, url: `/${lang}/support` },
    ],
  };
}
