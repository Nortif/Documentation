// Copies the public part of the Nortif Control API contract into api/:
// - api/openapi.json: only the operations that accept personal API tokens, the schemas they use and the
//   apiToken security scheme;
// - api/errors.json: the problem codes with their titles in the seven languages.
// Usage: node scripts/api/sync.mjs <path to openapi.json> <path to the i18n messages folder>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [openapiPath, messagesDir] = process.argv.slice(2);
if (!openapiPath || !messagesDir) {
  console.error('Usage: node scripts/api/sync.mjs <openapi.json> <messages folder>');
  process.exit(1);
}
const LANGS = ['en', 'es', 'de', 'fr', 'it', 'pt', 'ja'];
const root = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = JSON.parse(readFileSync(openapiPath, 'utf8'));

const paths = {};
for (const [path, ops] of Object.entries(doc.paths)) {
  for (const [method, op] of Object.entries(ops)) {
    const token = (op.security ?? []).find((s) => 'apiToken' in s);
    if (!token) continue;
    paths[path] ??= {};
    paths[path][method] = { ...op, security: [token] };
  }
}

// Keep only the schemas reachable from the kept operations
const used = new Set();
const visit = (node) => {
  if (Array.isArray(node)) return node.forEach(visit);
  if (!node || typeof node !== 'object') return;
  if (typeof node.$ref === 'string') {
    const name = node.$ref.split('/').pop();
    if (!used.has(name)) {
      used.add(name);
      visit(doc.components.schemas[name]);
    }
  }
  Object.values(node).forEach(visit);
};
visit(paths);
const schemas = Object.fromEntries([...used].sort().map((n) => [n, doc.components.schemas[n]]));

const out = {
  openapi: doc.openapi,
  info: doc.info,
  servers: doc.servers,
  components: { securitySchemes: { apiToken: doc.components.securitySchemes.apiToken }, schemas },
  paths: Object.fromEntries(Object.entries(paths).sort(([a], [b]) => a.localeCompare(b))),
};
mkdirSync(join(root, 'api'), { recursive: true });
writeFileSync(join(root, 'api', 'openapi.json'), `${JSON.stringify(out, null, 2)}\n`);

const titles = Object.fromEntries(
  LANGS.map((l) => [l, JSON.parse(readFileSync(join(messagesDir, `${l}.json`), 'utf8')).errors]),
);
const codes = Object.keys(titles.en);
for (const l of LANGS) {
  const missing = codes.filter((c) => !titles[l][c]);
  if (missing.length) throw new Error(`${l}: no title for ${missing.join(', ')}`);
}
writeFileSync(join(root, 'api', 'errors.json'), `${JSON.stringify({ codes, titles }, null, 2)}\n`);

const count = Object.values(paths).reduce((n, ops) => n + Object.keys(ops).length, 0);
console.log(`api/openapi.json: ${count} operations, ${used.size} schemas; api/errors.json: ${codes.length} codes`);
