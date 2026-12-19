// Fails the build when a page, a folder title or a UI string is missing in one of the seven languages,
// so the site never mixes languages. Run by `npm run build` before `next build`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';

const LANGS = ['en', 'es', 'de', 'fr', 'it', 'pt', 'ja'];
const TRANSLATED = LANGS.slice(1);
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const problems = [];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

// Pages (name.mdx = English, name.<lang>.mdx) and folder metadata (meta.json, meta.<lang>.json)
const docs = join(root, 'content', 'docs');
const files = new Set(walk(docs).map((f) => relative(docs, f).replaceAll('\\', '/')));
const LANG_SUFFIX = new RegExp(`\\.(${TRANSLATED.join('|')})\\.(mdx|json)$`);
for (const file of files) {
  const translated = LANG_SUFFIX.exec(file);
  if (translated) {
    const english = file.replace(LANG_SUFFIX, '.$2');
    if (!files.has(english)) problems.push(`${file}: no English source ${english}`);
    continue;
  }
  if (!/\.(mdx|json)$/.test(file)) continue;
  for (const lang of TRANSLATED) {
    const target = file.replace(/\.(mdx|json)$/, `.${lang}.$1`);
    if (!files.has(target)) problems.push(`${file}: missing ${lang} translation ${target}`);
  }
}

// UI strings: the same keys, non-empty, in every catalogue; the Fumadocs keys all present
const flatten = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]],
  );
const catalogues = Object.fromEntries(
  LANGS.map((l) => [l, new Map(flatten(JSON.parse(readFileSync(join(root, 'messages', `${l}.json`), 'utf8'))))]),
);
for (const lang of LANGS) {
  for (const [key, value] of catalogues[lang]) {
    if (typeof value !== 'string' || value.trim() === '') problems.push(`messages/${lang}.json: empty ${key}`);
  }
  for (const key of catalogues.en.keys()) {
    if (!catalogues[lang].has(key)) problems.push(`messages/${lang}.json: missing ${key}`);
  }
  for (const key of catalogues[lang].keys()) {
    if (!catalogues.en.has(key)) problems.push(`messages/${lang}.json: unknown ${key}`);
  }
}
try {
  const require = createRequire(join(root, 'package.json'));
  const keysFile = join(require.resolve('fumadocs-ui/i18n').replace(/i18n\.js$/, ''), '.translations', 'keys.json.js');
  const { default: uiKeys } = await import(`file://${keysFile.replaceAll('\\', '/')}`);
  for (const key of uiKeys) {
    if (!catalogues.en.has(`ui.${key}`)) problems.push(`messages/en.json: Fumadocs key missing: ui.${key}`);
  }
} catch (err) {
  problems.push(`cannot read the Fumadocs UI keys (${err.message})`);
}

if (problems.length) {
  console.error(`i18n check failed (${problems.length}):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`i18n check ok: ${files.size} content files, ${catalogues.en.size} UI strings x ${LANGS.length} languages`);
