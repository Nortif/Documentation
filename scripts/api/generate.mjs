// Writes the Nortif Control REST API reference pages in seven languages from api/openapi.json,
// api/errors.json and the texts in api/text/<lang>.json. Runs before `next dev` and `next build`.
//
// English texts come from the OpenAPI document; each translated text records the English
// `source` it was translated from. A missing translation, or one whose source no longer matches the
// OpenAPI text, fails the run with the list of texts to translate (`--report` prints them as JSON).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LANGS = ['en', 'es', 'de', 'fr', 'it', 'pt', 'ja'];
const root = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const doc = read('api/openapi.json');
const errors = read('api/errors.json');
const examples = read('api/examples.json');
const text = Object.fromEntries(LANGS.map((l) => [l, read(`api/text/${l}.json`)]));
const schemas = doc.components.schemas;
const OUT = join(root, 'content', 'docs', 'interfaces', 'control-api');
const SERVER = doc.servers?.[0]?.url ?? 'https://api.nortif.com';

/** Commands that need a signed-in session: an API token cannot send them, so the reference leaves them out. */
const SESSION_COMMANDS = ['proc_start', 'proc_input', 'proc_cancel', 'jog'];
schemas.CommandRequest.oneOf = schemas.CommandRequest.oneOf.filter((v) => !SESSION_COMMANDS.includes(v.properties.name.const));

/** Fields that only the web app needs: named in one sentence instead of filling the tables. */
const WEB_ONLY = {
  StationDevice: ['can_manage'],
  DeviceDetail: [/^settings_(v\d+_)?supported$/, 'alarm_clear_supported', 'can_manage'],
  'DeviceDetail.sense_info': ['build', 'map', 'boot', 'baud', 'format', 'bundled'],
};
const isWebOnly = (key, prop) =>
  (WEB_ONLY[key.replace(/^schema\./, '')] ?? []).some((w) => (w instanceof RegExp ? w.test(prop) : w === prop));

/** Error codes a request with an API token can get; the others belong to the web app and are only listed. */
const TOKEN_ERRORS = [
  'bad_request', 'validation_failed', 'unauthorized', 'forbidden', 'not_found', 'method_not_allowed', 'conflict',
  'device_offline', 'idempotency_key_invalid', 'idempotency_key_reused', 'idempotency_in_progress', 'too_many_requests',
  'unsupported_media_type', 'payload_too_large', 'not_configured', 'not_ready', 'internal',
];

/** Pages of the reference: one per OpenAPI tag, in this order. */
const GROUPS = [
  { tag: 'Account', slug: 'account' },
  { tag: 'Stations', slug: 'stations' },
  { tag: 'Devices', slug: 'devices' },
  { tag: 'Satellites', slug: 'tracking' },
];

// ---------- operations ----------
const operations = [];
for (const [path, ops] of Object.entries(doc.paths)) {
  for (const [method, op] of Object.entries(ops)) operations.push({ path, method, op });
}
const ORDER = ['getMe', 'listStations', 'getStation', 'listStationDevices', 'getDevice', 'getDeviceState', 'streamStation', 'sendCommand', 'getCommand', 'getTracking', 'startTracking', 'stopTracking'];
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
/**
 * An object schema; a choice between object forms (`anyOf`, or `oneOf` without a command name) reads as one object
 * with the fields of every form, required only when every form requires it (e.g. `rotate` with `ch` and `deg` or with
 * `targets`). The descriptions say which fields go together.
 */
function view(s) {
  const o = deref(s);
  const alts = o?.anyOf ?? (o?.oneOf && !variantOf(o.oneOf[0]) ? o.oneOf : undefined);
  if (!alts || o.properties) return o;
  const forms = alts.map(deref);
  if (!forms.length || forms.some((f) => !f?.properties)) return o;
  const properties = Object.assign({}, ...forms.map((f) => f.properties));
  const required = (forms[0].required ?? []).filter((p) => forms.every((f) => (f.required ?? []).includes(p)));
  return { ...o, properties, required };
}

function collectSchema(s, key, seen = new Set()) {
  const name = refName(s);
  if (name) {
    if (seen.has(name)) return;
    return collectSchema(schemas[name], `schema.${name}`, new Set([...seen, name]));
  }
  if (!s || typeof s !== 'object') return;
  add(`${key}._`, s.description);
  // a list: the texts of its items
  if (s.type === 'array') return collectSchema(s.items, `${key}.items`, seen);
  if (s.oneOf && variantOf(s.oneOf[0])) {
    for (const v of s.oneOf) collectSchema(v, `${key}.${variantOf(v)}`, seen);
    return;
  }
  for (const [p, ps] of Object.entries(view(s)?.properties ?? {})) {
    if (isWebOnly(key, p)) continue;
    add(`${key}.${p}`, ps.description ?? deref(ps)?.description);
    const inner = nonNull(ps);
    const target = inner.type === 'array' ? inner.items : inner;
    const t = view(target);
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
    t = [...new Set(alts)].join(' \\| ');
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

/** The name and arguments of a command, which the OpenAPI document leaves undescribed. */
const commandText = (lang, key, p) =>
  key.startsWith('schema.CommandRequest.') && (p === 'name' || p === 'args') ? L(lang, p === 'name' ? 'commandName' : 'commandArgs') : '';

/** Table rows for an object schema: nested objects become `parent.child`, arrays of objects `parent[].child`. */
function rows(lang, s, key, prefix = '') {
  const obj = view(s);
  const out = [];
  for (const [p, ps] of Object.entries(obj?.properties ?? {})) {
    if (isWebOnly(key, p)) continue;
    const name = `${prefix}${p}`;
    const required = (obj.required ?? []).includes(p);
    out.push(`| \`${name}\` | ${typeOf(ps)} | ${required ? L(lang, 'yes') : L(lang, 'no')} | ${md(tr(lang, `${key}.${p}`) ?? commandText(lang, key, p), true)} |`);
    const inner = nonNull(ps);
    const target = inner.type === 'array' ? inner.items : inner;
    const t = view(target);
    const childKey = refName(target) ? `schema.${refName(target)}` : `${key}.${p}`;
    if (t?.properties) out.push(...rows(lang, target, childKey, `${name}${inner.type === 'array' ? '[]' : ''}.`));
  }
  return out;
}

/** One sentence with the fields the tables leave out. */
function webOnlyNote(lang, obj, key, prefix = '') {
  const names = [];
  const visit = (o, k, pre) => {
    for (const [p, ps] of Object.entries(view(o)?.properties ?? {})) {
      if (isWebOnly(k, p)) names.push(`\`${pre}${p}\``);
      else if (view(nonNull(ps))?.properties) visit(nonNull(ps), `${k}.${p}`, `${pre}${p}.`);
    }
  };
  visit(obj, key, prefix);
  return names.length ? [`${L(lang, 'webOnly')} ${names.join(', ')}.`] : [];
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
  } else if (obj?.properties) parts.push(`${head}\n${rows(lang, s, key).join('\n')}`, ...webOnlyNote(lang, obj, key));
  else if (obj?.type === 'array' && deref(obj.items)?.properties) {
    const item = refName(obj.items) ? `schema.${refName(obj.items)}` : `${key}.items`;
    parts.push(`${L(lang, 'arrayOf')}\n\n${head}\n${rows(lang, obj.items, item, '[].').join('\n')}`, ...webOnlyNote(lang, deref(obj.items), item));
  } else parts.push(`${L(lang, 'type')}: ${typeOf(s)}`);
  return parts.join('\n\n');
}

// ---------- examples (api/examples.json, checked against the schemas) ----------
const DEVICE_ID = examples.StationDevice.id;

/** The example must have every field the reference shows and no other, so it cannot drift from the API. */
function checkExample(name, value, s, key, path = name) {
  const obj = view(nonNull(s));
  if (value === null) {
    if (!isNullable(s) && !(Array.isArray(s.type) && s.type.includes('null'))) throw new Error(`examples.json: ${path} cannot be null`);
    return;
  }
  if (obj?.oneOf) {
    const v = obj.oneOf.find((o) => variantOf(o) === value.name);
    if (!v) throw new Error(`examples.json: ${path} has an unknown name`);
    return checkExample(name, value, v, `${key}.${value.name}`, path);
  }
  if (obj?.enum && !obj.enum.includes(value)) throw new Error(`examples.json: ${path} is not one of ${obj.enum.join(', ')}`);
  if (Array.isArray(value)) return value.forEach((v, i) => checkExample(name, v, obj.items, key, `${path}[${i}]`));
  if (!obj?.properties) return;
  for (const [p, ps] of Object.entries(obj.properties)) {
    if (isWebOnly(key, p) || !(p in value)) {
      if (!isWebOnly(key, p) && (obj.required ?? []).includes(p)) throw new Error(`examples.json: ${path}.${p} is missing`);
      continue;
    }
    const inner = nonNull(ps);
    checkExample(name, value[p], ps, refName(inner) ? `schema.${refName(inner)}` : `${key}.${p}`, `${path}.${p}`);
  }
  for (const p of Object.keys(value)) if (!(p in obj.properties)) throw new Error(`examples.json: ${path}.${p} is not in the API`);
}
for (const [name, value] of Object.entries(examples)) checkExample(name, value, { $ref: `#/components/schemas/${name}` }, `schema.${name}`);

/** The example of a request or response body: its own, or a list with one item. */
function example(s) {
  if (s?.type === 'array') return [example(s.items)];
  const value = examples[refName(s)];
  if (!value) throw new Error(`examples.json: no example for ${refName(s) ?? 'an unnamed schema'}`);
  return value;
}
/** Pretty JSON; "…": "…" in an example becomes a bare … (fields left out). */
const json = (v) => `\`\`\`json\n${JSON.stringify(v, null, 2).replaceAll('"…": "…"', '…')}\n\`\`\``;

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
    if (id === 'sendCommand') out.push(L(lang, 'commandsNote'));
    out.push(schemaBlock(lang, body, `schema.${refName(body) ?? `${id}.body`}`));
    out.push(`${L(lang, 'example')}:\n\n${json(example(body))}`);
  }
  const ok = successOf(op);
  const res = responseSchema(ok.response);
  out.push(`### ${L(lang, 'response')} \`${ok.status}\` [#${id.toLowerCase()}-response]`);
  out.push(md(tr(lang, `op.${id}.response`)));
  if (res?.type === 'text/event-stream') {
    out.push(`${L(lang, 'eventStream')}\n\n\`\`\`text\nevent: state\ndata: {"device_id":"${DEVICE_ID}","state":{…}}\n\n: ping\n\`\`\``);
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
  const codes = TOKEN_ERRORS.map(
    (c) => `### \`${c}\` [#${c}]\n\n**${md(errors.titles[lang][c])}.** ${L(lang, `error_${c}`)}`,
  ).join('\n\n');
  // the web app's codes keep their anchors: https://docs.nortif.com/api/errors/<code> opens them
  const webCodes = errors.codes
    .filter((c) => !TOKEN_ERRORS.includes(c))
    .map((c) => `### \`${c}\` [#${c}]\n\n${md(errors.titles[lang][c])}.`)
    .join('\n\n');
  const body = [
    md(L(lang, 'errorsIntro')),
    `${L(lang, 'example')}:\n\n${json({ type: 'https://docs.nortif.com/api/errors/device_offline', title: errors.titles[lang].device_offline, status: 409, detail: 'The Drive is offline; commands are never queued', code: 'device_offline', request_id: '84a4d0c8-f224-4222-9261-3299464f5014' })}`,
    problemBlock,
    `## ${L(lang, 'errorCodes')}`,
    codes,
    `## ${L(lang, 'webErrorCodes')}`,
    L(lang, 'webErrorsIntro'),
    webCodes,
  ].join('\n\n');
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
