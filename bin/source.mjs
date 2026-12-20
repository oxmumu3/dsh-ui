import fs from 'node:fs';
import { templateCase } from './template-case.mjs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
export const registry = JSON.parse(read('registry.json'));
const index = new Map(registry.primitives.map((item) => [item.id, item]));
const configName = 'dsh-ui.config.json';
const hash = (text) => createHash('sha256').update(text).digest('hex');
export function rewritePrefix(text, prefix) {
  return text.replace(/\bdui-/g, () => prefix + '-');
}

function settings(flags, previous = {}) {
  const { prefix = 'dui', flavor = 'react', skin = 'native' } = { ...previous, ...flags };
  if (!/^[a-z][a-z0-9-]{0,20}$/.test(prefix) || typeof prefix !== 'string') throw Error('Invalid prefix');
  if (!['dom', 'react'].includes(flavor)) throw Error('Unsupported flavor');
  if (!['native', 'paper'].includes(skin)) throw Error('Unknown skin');
  if (
    previous.prefix &&
    (prefix !== previous.prefix || flavor !== previous.flavor || skin !== previous.skin)
  )
    throw Error('Existing config differs. Generate into a clean directory to migrate.');
  return { prefix, flavor, skin };
}

// Never follow a plugin-controlled symlink while planning or applying a copy.
function local(dir, key) {
  let file = dir;
  for (const part of key.split('/')) {
    if (!part || part === '.' || part === '..' || /[\\:]/.test(part)) throw Error('Invalid source path');
    file = path.join(file, part);
    if (fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error('Symlink refused: ' + key);
  }
  return file;
}
function materialize(dir, config, previous, files, flags) {
  const entries = Object.entries(files).map(([key, body]) => {
    const file = local(dir, key);
    const current = fs.existsSync(file) ? hash(fs.readFileSync(file)) : null;
    const next = hash(body),
      base = previous.sha256?.[key];
    const state =
      current === next ? 'same' : current === null ? 'new' : current === base ? 'update' : 'conflict';
    return { key, state, current, next };
  });
  const conflicts = entries.filter((item) => item.state === 'conflict').map((item) => item.key);
  const changes = entries.filter((item) => item.state !== 'same');
  if (!flags['dry-run'] && conflicts.length)
    throw Error('Local edits preserved. Resolve first: ' + conflicts.join(', '));
  if (!flags['dry-run']) {
    for (const { key, state } of changes) {
      const file = local(dir, key);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, files[key], { flag: state === 'new' ? 'wx' : 'w' });
    }
    const manifest = {
      schema: 'dsh-ui/2',
      version: registry.version,
      ...config,
      sha256: Object.fromEntries(entries.map((row) => [row.key, row.next])),
    };
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(local(dir, configName), JSON.stringify(manifest, null, 2) + '\n');
  }
  return {
    ok: !conflicts.length,
    dir,
    ...config,
    version: registry.version,
    dryRun: !!flags['dry-run'],
    changes,
    conflicts,
  };
}
function existing(dir) {
  const file = local(dir, configName);
  if (!fs.existsSync(file)) return {};
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!['dsh-ui/1.0', 'dsh-ui/2'].includes(data.schema)) throw Error('Unknown config schema');
  return data;
}
export function components(names, flavor) {
  const found = new Set();
  for (const id of names.includes('all') ? [...index.keys()] : names) {
    if (!index.has(id)) throw Error('Unknown primitive ' + id);
    for (const dep of index.get(id).dependencies[flavor]) found.add(dep);
    found.add(id);
  }
  return [...found];
}
function install(names, flags) {
  const dir = path.resolve(flags.dir || '.'),
    prev = existing(dir);
  if (prev.template) throw Error('Use update for a generated template');
  const cfg = settings(flags, prev),
    { prefix, flavor } = cfg;
  const ids = components([...(prev.components || []), ...names], flavor);
  const copied = [...(flavor === 'dom' && ids.length ? ['_dom'] : []), ...ids].map((id) => id + '.js');
  const files = {};
  const put = (dest, body) => (files['src-ui/' + dest] = rewritePrefix(body, prefix));
  put(prefix + '-tokens.css', read(registry.tokensFile));
  put(prefix + '-ui.css', read(registry.stylesFile));
  put('package.json', '{"type":"module"}\n');
  for (const file of copied) put(file, read('registry/' + flavor + '/' + file));
  const barrel = copied.map((name) => "export * from './" + name + "';").join('\n');
  put(
    'index.js',
    flavor === 'react' && ids.length === index.size
      ? read('registry/react/index.js') + '\n' + barrel + '\n'
      : barrel + '\n',
  );
  const result = materialize(dir, { ...cfg, components: ids }, prev, files, flags);
  return { ...result, uiDir: path.join(dir, 'src-ui'), copied };
}
export function cmdInit(flags = {}) {
  return install([], flags);
}
export function cmdAdd(names, flags = {}) {
  if (!names.length) throw Error('Specify component ids or all');
  return install(names, flags);
}
export function cmdTemplate(name, dest, flags = {}) {
  const spec = registry.templates.find((t) => t.id === name);
  if (!spec || !dest) throw Error('Expected template <id> <outDir>');
  const dir = path.resolve(dest),
    prev = existing(dir);
  if (prev.schema && prev.template !== name) throw Error('Output is already configured');
  const cfg = settings(flags, prev);
  if (cfg.flavor !== 'react' || cfg.skin !== 'native')
    throw Error('Templates use Host React and native skin');
  const files = {};
  for (const key of spec.files) files[key] = rewritePrefix(read(spec.dir + '/' + key), cfg.prefix);
  files['tokens/dsh-tokens.css'] = rewritePrefix(read(registry.tokensFile), cfg.prefix);
  files['tokens/dsh-ui.css'] = rewritePrefix(read(registry.stylesFile), cfg.prefix);
  files['LICENSE'] = read('LICENSE');
  files['THIRD_PARTY_NOTICES.md'] = read('THIRD_PARTY_NOTICES.md');
  const copy = (from, to = from) => (files[to] = rewritePrefix(read(from), cfg.prefix));
  for (const name of ['client.js', 'model.js', 'proposal.js', 'view.js', 'style.css'])
    copy('tasks/inspector/' + name);
  const ids = ['_dom', ...components(registry.tasks[0].primitives, 'dom')];
  for (const id of ids) copy('registry/dom/' + id + '.js');
  // Keep the canonical re-export order so a fresh rebuild matches the template byte for byte.
  files['registry/dom/index.js'] =
    read('registry/dom/index.js')
      .split('\n')
      .filter((line) => ids.some((id) => line.includes("from './" + id + ".js'")))
      .join('\n') + '\n';
  for (const name of ['preview.html', 'preview-host.js', 'prepare.mjs'])
    copy('tasks/inspector/preview/' + name, name);
  files['case.json'] = rewritePrefix(JSON.stringify(templateCase(spec.slot), null, 2) + '\n', cfg.prefix);
  return {
    ...materialize(dir, { ...cfg, template: name, slot: spec.slot }, prev, files, flags),
    outDir: dir,
  };
}
export function update(flags) {
  const dir = path.resolve(flags.dir || '.'),
    prev = existing(dir);
  if (!prev.schema) throw Error('Run init or template first');
  const opts = { ...flags, 'dry-run': !flags.apply || flags['dry-run'] };
  return prev.template ? cmdTemplate(prev.template, dir, opts) : install([], opts);
}
