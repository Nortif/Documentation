// Writes the Nortif Control REST API reference pages in four languages from api/openapi.json,
// api/errors.json and the texts in api/text/<lang>.json. Runs before `next dev` and `next build`.
//
// English texts come from the OpenAPI document; each Spanish, German and French text records the English
// `source` it was translated from. A missing translation, or one whose source no longer matches the
// OpenAPI text, fails the run with the list of texts to translate (`--report` prints them as JSON).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LANGS = ['en', 'es', 'de', 'fr'];
const root = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const doc = read('api/openapi.json');
const errors = read('api/errors.json');
const text = Object.fromEntries(LANGS.map((l) => [l, read(`api/text/${l}.json`)]));
const schemas = doc.components.schemas;
const OUT = join(root, 'content', 'docs', 'interfaces', 'control-api');
const SERVER = doc.servers?.[0]?.url ?? 'https://api.nortif.com';

/** Pages of the reference: one per OpenAPI tag, in this order. */
const GROUPS = [
  { tag: 'Stations', slug: 'stations' },
  { tag: 'Devices', slug: 'devices' },
];

// ---------- operations ----------
const operations = [];
for (const [path, ops] of Object.entries(doc.paths)) {
  for (const [method, op] of Object.entries(ops)) operations.push({ path, method, op });
}
const ORDER = ['listStations', 'getStation', 'listStationDevices', 'getDevice', 'getDeviceState', 'streamStation', 'sendCommand', 'getCommand'];
operations.sort((a, b) => {
  const ia = ORDER.indexOf(a.op.operationId);
  const ib = ORDER.indexOf(b.op.operationId);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.path.localeCompare(b.path);
});

// ---------- English texts from OpenAPI ----------
const english = new Map();
const add = (key, value) => {
  if (typeof value === 'string' && value.trim()) english.set(key, value.trim());
};
const refName = (s) => (s?.$ref ? s.$ref.split('/').pop() : undefined);
const deref = (s) => (s?.$ref ? schemas[refName(s)] : s);

function collectSchema(s, key, seen = new Set()) {
  const name = refName(s);
  if (name) {
    if (seen.has(name)) return;
    return collectSchema(schemas[name], `schema.${name}`, new Set([...seen, name]));
  }
  if (!s || typeof s !== 'object') return;
  add(`${key}._`, s.description);
  if (s.oneOf && variantOf(s.oneOf[0])) {
    for (const v of s.oneOf) collectSchema(v, `${key}.${variantOf(v)}`, seen);
    return;
  }
  for (const [p, ps] of Object.entries(s.properties ?? {})) {
    add(`${key}.${p}`, ps.description ?? deref(ps)?.description);
    const inner = nonNull(ps);
    const target = inner.type === 'array' ? inner.items : inner;
    const t = deref(target);
    if (t?.properties || t?.oneOf) collectSchema(target, `${key}.${p}`, seen);
  }
}

for (const { op } of operations) {
  const id = op.operationId;
  add(`op.${id}.summary`, op.summary);
  add(`op.${id}.description`, op.description);
  for (const p of op.parameters ?? []) add(`op.${id}.param.${p.name}`, p.description);
  const ok = successOf(op);
  add(`op.${id}.response`, ok.response.description);
  const body = op.requestBody?.content?.['application/json']?.schema;
  if (body) collectSchema(body, `schema.${refName(body) ?? `${id}.body`}`);
  const res = responseSchema(ok.response);
  // An event stream is described by its own text (label eventStream), not by a schema
  if (res && res.type !== 'text/event-stream') collectSchema(res.schema, `schema.${refName(res.schema) ?? `${id}.response`}`);
}
if (schemas.Problem) collectSchema({ $ref: '#/components/schemas/Problem' }, 'schema.Problem');

// ---------- translations ----------
const problems = [];
const report = {};
for (const lang of LANGS.slice(1)) {
  const t = text[lang].openapi ?? {};
  for (const [key, en] of english) {
    const entry = t[key];
    if (!entry) {
      problems.push(`api/text/${lang}.json: missing ${key}`);
      (report[lang] ??= {})[key] = { source: en, text: '' };
    } else if (entry.source !== en) {
      problems.push(`api/text/${lang}.json: outdated ${key} (the English text changed)`);
      (report[lang] ??= {})[key] = { source: en, text: entry.text };
    } else if (!entry.text?.trim()) problems.push(`api/text/${lang}.json: empty ${key}`);
  }
  for (const key of Object.keys(t)) if (!english.has(key)) problems.push(`api/text/${lang}.json: unused ${key}`);
  for (const key of Object.keys(text.en.labels)) {
    if (!text[lang].labels?.[key]?.trim()) problems.push(`api/text/${lang}.json: missing label ${key}`);
  }
}
if (process.argv.includes('--report')) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}
if (problems.length) {
  console.error(`API reference: ${problems.length} text(s) to translate or update:\n- ${problems.join('\n- ')}`);
  console.error('Run `node scripts/api/generate.mjs --report` for the English sources.');
  process.exit(1);
}

// ---------- rendering ----------
const tr = (lang, key) => (lang === 'en' ? english.get(key) : text[lang].openapi[key]?.text);
const L = (lang, key) => text[lang].labels[key];

/** Escapes text for MDX outside code spans (`{`, `}`, `<`, `>`), and pipes inside tables. */
function md(value, table = false) {
  if (!value) return '';
  return value
    .split(/(`[^`]*`)/)
    .map((part, i) =>
      i % 2
        ? part
        : part.replaceAll('{', '&#123;').replaceAll('}', '&#125;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
    )
    .join('')
    .replaceAll('|', table ? '\\|' : '|')
    .replaceAll('\n', table ? ' ' : '\n');
}

function nonNull(s) {
  const alts = s?.anyOf ?? s?.oneOf;
  if (alts) {
    const rest = alts.filter((a) => a.type !== 'null');
    if (rest.length === 1 && rest.length !== alts.length) return rest[0];
  }
  return s ?? {};
}
const isNullable = (s) => Boolean((s?.anyOf ?? s?.oneOf)?.some((a) => a.type === 'null'));
function variantOf(s) {
  const c = deref(s)?.properties?.name?.const;
  return typeof c === 'string' ? c : undefined;
}

function typeOf(s) {
  const nullable = isNullable(s);
  const inner = deref(nonNull(s));
  let t;
  if (inner.const !== undefined) t = `\`${JSON.stringify(inner.const)}\``;
  else if (inner.enum) t = inner.enum.map((v) => `\`${JSON.stringify(v)}\``).join(' \\| ');
  else if (inner.anyOf || inner.oneOf) {
    const alts = (inner.anyOf ?? inner.oneOf).map((a) => (a.const !== undefined ? `\`${JSON.stringify(a.const)}\`` : a.type));
    t = alts.join(' \\| ');
  } else if (inner.type === 'array') t = `${typeOf(inner.items)}[]`;
  else if (inner.type === 'string') t = inner.format ? `string (${inner.format})` : 'string';
  else if (inner.type === 'number' || inner.type === 'integer') {
    const range =
      inner.minimum !== undefined && inner.maximum !== undefined && inner.maximum < 1e12
        ? ` (${inner.minimum}–${inner.maximum})`
        : '';
    t = `${inner.type}${range}`;
  } else if (Array.isArray(inner.type)) t = inner.type.join(' \\| ');
  else t = inner.type ?? 'object';
  return nullable ? `${t} \\| null` : t;
}

/** Table rows for an object schema: nested objects become `parent.child`, arrays of objects `parent[].child`. */
function rows(lang, s, key, prefix = '') {
  const obj = deref(s);
  const out = [];
  for (const [p, ps] of Object.entries(obj?.properties ?? {})) {
    const name = `${prefix}${p}`;
    const required = (obj.required ?? []).includes(p);
    out.push(`| \`${name}\` | ${typeOf(ps)} | ${required ? L(lang, 'yes') : L(lang, 'no')} | ${md(tr(lang, `${key}.${p}`), true)} |`);
    const inner = nonNull(ps);
    const target = inner.type === 'array' ? inner.items : inner;
    const t = deref(target);
    const childKey = refName(target) ? `schema.${refName(target)}` : `${key}.${p}`;
    if (t?.properties) out.push(...rows(lang, target, childKey, `${name}${inner.type === 'array' ? '[]' : ''}.`));
  }
  return out;
}

function schemaBlock(lang, s, key) {
  const head = `| ${L(lang, 'field')} | ${L(lang, 'type')} | ${L(lang, 'required')} | ${L(lang, 'description')} |\n|---|---|---|---|`;
  const obj = deref(s);
  const parts = [];
  const intro = tr(lang, `${key}._`);
  if (intro) parts.push(md(intro));
  if (obj?.oneOf && variantOf(obj.oneOf[0])) {
    for (const v of obj.oneOf) {
      parts.push(`**\`name: "${variantOf(v)}"\`**\n\n${head}\n${rows(lang, v, `${key}.${variantOf(v)}`).join('\n')}`);
    }
  } else if (obj?.properties) parts.push(`${head}\n${rows(lang, s, key).join('\n')}`);
  else if (obj?.type === 'array' && deref(obj.items)?.properties) {
    const item = refName(obj.items) ? `schema.${refName(obj.items)}` : `${key}.items`;
    parts.push(`${L(lang, 'arrayOf')}\n\n${head}\n${rows(lang, obj.items, item, '[].').join('\n')}`);
  } else parts.push(`${L(lang, 'type')}: ${typeOf(s)}`);
  return parts.join('\n\n');
}

// ---------- examples (generated from the schemas) ----------
const UUIDS = {
  station: '0193f1a2-5b6c-7d8e-9f01-23456789abcd',
  device: '0193f1a2-6c7d-7e8f-a012-3456789abcde',
  command: '0193f1a2-7d8e-7f90-b123-456789abcdef',
};
/** Example values for string fields without an `example` in the OpenAPI document. */
const STRINGS = {
  name: 'Home QTH',
  hw_rev: 'A',
  fw_version: '1.0.0',
  locator: 'IN83fg01aa',
  title: 'Not found',
  detail: 'No such station on your account',
  instance: '/v1/stations',
  path: 'args.az_deg',
  message: 'Too big',
  request_id: 'req_01H8Z',
  preset: 'EU',
};
function example(s, name = '') {
  if (!s) return null;
  if (s.$ref) return example(schemas[refName(s)], name);
  if (s.example !== undefined) return s.example;
  if (s.const !== undefined) return s.const;
  if (s.default !== undefined) return s.default;
  if (s.enum) return s.enum[0];
  if (s.oneOf || s.anyOf) return example((s.oneOf ?? s.anyOf).find((a) => a.type !== 'null'), name);
  const type = Array.isArray(s.type) ? s.type.find((t) => t !== 'null') : s.type;
  switch (type) {
    case 'object': {
      if (!s.properties) return {};
      return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, example(v, k)]));
    }
    case 'array':
      return [example(s.items, name)];
    case 'string':
      if (s.format === 'uuid') return name.includes('command') ? UUIDS.command : name.includes('station') ? UUIDS.station : UUIDS.device;
      if (s.format === 'date-time') return '2026-11-17T10:00:00.000Z';
      if (s.format === 'uri') return 'https://docs.nortif.com';
      return STRINGS[name] ?? 'string';
    case 'number':
    case 'integer':
      if (s.minimum !== undefined && s.maximum !== undefined && s.maximum < 1e6) return Math.round((s.minimum + s.maximum) / 2);
      return s.minimum ?? 0;
    case 'boolean':
      return false;
    default:
      return null;
  }
}
const json = (v) => `\`\`\`json\n${JSON.stringify(v, null, 2)}\n\`\`\``;

function successOf(op) {
  const [status, response] = Object.entries(op.responses).find(([s]) => /^2/.test(s));
  return { status, response };
}
function responseSchema(response) {
  const [type, c] = Object.entries(response.content ?? {})[0] ?? [];
  return c ? { type, schema: c.schema } : undefined;
}

const VARS = { id: null, commandId: '$COMMAND_ID' };
function curl(path, method, op) {
  const url = `${SERVER}${path
    .replace('{commandId}', VARS.commandId)
    .replace('/stations/{id}', '/stations/$STATION_ID')
    .replace('/devices/{id}', '/devices/$DEVICE_ID')}`;
  const lines = [`curl${method === 'get' ? '' : ` -X ${method.toUpperCase()}`}${responseSchema(successOf(op).response)?.type === 'text/event-stream' ? ' -N' : ''} "${url}"`, '  -H "Authorization: Bearer $NORTIF_TOKEN"'];
  const body = op.requestBody?.content?.['application/json']?.schema;
  if ((op.parameters ?? []).some((p) => p.name === 'Idempotency-Key')) lines.push('  -H "Idempotency-Key: $(uuidgen)"');
  if (body) {
    lines.push('  -H "Content-Type: application/json"');
    lines.push(`  -d '${JSON.stringify(example(body))}'`);
  }
  return `\`\`\`sh\n${lines.join(' \\\n')}\n\`\`\``;
}

/** Description of path ids, which the OpenAPI document leaves undescribed. */
function idLabel(lang, path, name) {
  if (name === 'commandId') return L(lang, 'idCommand');
  if (name === 'id') return path.startsWith('/v1/stations') ? L(lang, 'idStation') : L(lang, 'idDevice');
  return '';
}

function operationSection(lang, { path, method, op }) {
  const id = op.operationId;
  const scope = op.security?.[0]?.apiToken?.includes('station:control') ? L(lang, 'scopeControl') : L(lang, 'scopeRead');
  const out = [`## ${md(tr(lang, `op.${id}.summary`))} [#${id.toLowerCase()}]`, `\`${method.toUpperCase()} ${path}\` · ${L(lang, 'scope')}: ${scope}`];
  const description = tr(lang, `op.${id}.description`);
  if (description) out.push(md(description));
  const params = (op.parameters ?? []).filter((p) => p.in !== 'header' || p.name === 'Idempotency-Key');
  if (params.length) {
    out.push(`### ${L(lang, 'parameters')} [#${id.toLowerCase()}-parameters]`);
    out.push(
      `| ${L(lang, 'name')} | ${L(lang, 'in')} | ${L(lang, 'type')} | ${L(lang, 'required')} | ${L(lang, 'description')} |\n|---|---|---|---|---|\n` +
        params
          .map(
            (p) =>
              `| \`${p.name}\` | ${L(lang, `in_${p.in}`)} | ${typeOf(p.schema)} | ${p.required ? L(lang, 'yes') : L(lang, 'no')} | ${md(tr(lang, `op.${id}.param.${p.name}`) ?? idLabel(lang, path, p.name), true)} |`,
          )
          .join('\n'),
    );
  }
  const body = op.requestBody?.content?.['application/json']?.schema;
  if (body) {
    out.push(`### ${L(lang, 'requestBody')} [#${id.toLowerCase()}-request]`);
    out.push(schemaBlock(lang, body, `schema.${refName(body) ?? `${id}.body`}`));
    out.push(`${L(lang, 'example')}:\n\n${json(example(body))}`);
  }
  const ok = successOf(op);
  const res = responseSchema(ok.response);
  out.push(`### ${L(lang, 'response')} \`${ok.status}\` [#${id.toLowerCase()}-response]`);
  out.push(md(tr(lang, `op.${id}.response`)));
  if (res?.type === 'text/event-stream') {
    out.push(`${L(lang, 'eventStream')}\n\n\`\`\`text\nevent: state\ndata: {"device_id":"${UUIDS.device}","state":{…}}\n\n: ping\n\`\`\``);
  } else if (res) {
    out.push(schemaBlock(lang, res.schema, `schema.${refName(res.schema) ?? `${id}.response`}`));
    out.push(`${L(lang, 'example')}:\n\n${json(example(res.schema))}`);
  }
  out.push(`${L(lang, 'request')}:\n\n${curl(path, method, op)}`);
  return out.join('\n\n');
}

function page(lang, title, description, body) {
  const q = (s) => JSON.stringify(s);
  return `---\ntitle: ${q(title)}\ndescription: ${q(description)}\n---\n\n{/* Generated by scripts/api/generate.mjs from api/openapi.json. Do not edit. */}\n\n${body}\n`;
}
const fileFor = (slug, lang) => join(OUT, lang === 'en' ? `${slug}.mdx` : `${slug}.${lang}.mdx`);

mkdirSync(OUT, { recursive: true });
for (const lang of LANGS) {
  for (const g of GROUPS) {
    const ops = operations.filter((o) => o.op.tags?.includes(g.tag));
    const body = [md(L(lang, `${g.slug}Intro`)), ...ops.map((o) => operationSection(lang, o))].join('\n\n');
    writeFileSync(fileFor(g.slug, lang), page(lang, L(lang, `${g.slug}Title`), L(lang, `${g.slug}Description`), body));
  }
  const problemBlock = schemaBlock(lang, { $ref: '#/components/schemas/Problem' }, 'schema.Problem');
  const codes = errors.codes
    .map((c) => `### \`${c}\` [#${c}]\n\n${md(errors.titles[lang][c])}`)
    .join('\n\n');
  const body = [md(L(lang, 'errorsIntro')), problemBlock, `## ${L(lang, 'errorCodes')}`, codes].join('\n\n');
  writeFileSync(fileFor('errors', lang), page(lang, L(lang, 'errorsTitle'), L(lang, 'errorsDescription'), body));

  // rotctld bridge example: translated text around the one script in public/examples
  const script = readFileSync(join(root, 'public', 'examples', 'nortif_rotctld.py'), 'utf8').trimEnd();
  const step = (n) => `${n}. ${md(L(lang, `rotctldStep${n}`))}`;
  const rotctld = [
    md(L(lang, 'rotctldIntro')),
    `## ${L(lang, 'rotctldSetup')}`,
    [1, 2, 3].map(step).join('\n'),
    '```sh\nNORTIF_TOKEN=nt_... python3 nortif_rotctld.py --drive $DEVICE_ID --channel 1\n```',
    step(4),
    md(L(lang, 'rotctldNotes')),
    `## ${L(lang, 'rotctldScript')}`,
    `${md(L(lang, 'rotctldDownload'))} [nortif_rotctld.py](/examples/nortif_rotctld.py)`,
    `\`\`\`python title="nortif_rotctld.py"\n${script}\n\`\`\``,
  ].join('\n\n');
  writeFileSync(fileFor('rotctld', lang), page(lang, L(lang, 'rotctldTitle'), L(lang, 'rotctldDescription'), rotctld));
}
console.log(`API reference: ${operations.length} operations, ${errors.codes.length} error codes, ${english.size} texts x ${LANGS.length} languages`);
