# Nortif Documentation

User documentation for the Nortif products: **Nortif Drive**, **Nortif Sense** and **Nortif Control**. Published at **[docs.nortif.com](https://docs.nortif.com)**.

It covers:
- user manuals and installation guides,
- the system architecture overview,
- interface specifications (Nortif Sense Modbus RTU, Nortif Control REST API).

Available in English, Spanish, German and French. Built with [Fumadocs](https://fumadocs.dev) on Next.js as a static site.

Products and support: [nortif.com](https://nortif.com).

## Structure

```
content/docs/          pages (MDX) and folder metadata, one file per language
  index.mdx            start page (product overview)
  drive/ sense/ control/ architecture/ interfaces/ support/
messages/<lang>.json   interface strings: `site` (our texts) and `ui` (Fumadocs interface)
app/[lang]/            documentation pages under /en, /es, /de, /fr
app/(root)/            the bare / : picks a language and redirects
app/global-not-found.tsx   404 page in all four languages
lib/                   i18n setup, content source, navigation, fonts
public/brand/          logos from the Nortif brand style guide
scripts/check-i18n.mjs translation check, run before every build
```

## Languages

Every URL starts with the language: `/en/…`, `/es/…`, `/de/…`, `/fr/…`. The bare `/` opens the language the visitor used last on this site, else the first supported browser language, else English.

Each page exists in four files: `name.mdx` (English) and `name.es.mdx`, `name.de.mdx`, `name.fr.mdx`. Folder metadata works the same way (`meta.json`, `meta.es.json`, …). `npm run check:i18n` fails when a page, a folder title or an interface string is missing in any language, and `npm run build` runs it first, so a mixed-language site cannot be built.

## Adding a page

1. Write `content/docs/<section>/<name>.mdx` in English with `title` and `description` in the front matter.
2. Add the Spanish, German and French files next to it.
3. Add `<name>` to `pages` in the folder's `meta.json` and in its three translations.
4. `npm run build` (or `npm run check:i18n` for the translation check alone).

## Development

Requires Node.js 24.

```sh
npm ci
npm run dev          # http://localhost:3000
npm run build        # translation check + static export to out/
npm start            # serves out/ at http://localhost:3000
npm run lint
npm run types:check
```

## Deployment

The site is a static export (`out/`) served by **Cloudflare Pages** at **docs.nortif.com**:

- Build command: `npm ci && npm run build`
- Build output directory: `out`
- Environment: `NODE_VERSION=24`
- Custom domain: `docs.nortif.com`

Cloudflare Pages serves `/en/drive` from `en/drive.html` and uses `404.html` for unknown paths. No server functions or secrets are needed.
