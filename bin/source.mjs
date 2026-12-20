import fs from 'node:fs';
import { templateCase } from './template-case.mjs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { rewritePrefix } from '../lib/static-core.mjs';

export { rewritePrefix };
export const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
export const registry = JSON.parse(read('registry.json'));
const index = new Map(registry.primitives.map((item) => [item.id, item]));
export const JOURNEY_IDS = [
  'revision-controller',
  'transaction-gate',
  'collection-focus',
  'draft-store',
  'session-handoff',
];
const configName = 'dsh-ui.config.json';
const hash = (text) => createHash('sha256').update(text).digest('hex');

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

function materialize(dir, config, previous, files, flags, { mergeSha = false } = {}) {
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
    const sha256 = mergeSha
      ? { ...(previous.sha256 || {}), ...Object.fromEntries(entries.map((row) => [row.key, row.next])) }
      : Object.fromEntries(entries.map((row) => [row.key, row.next]));
    const manifest = {
      schema: 'dsh-ui/2',
      version: registry.version,
      ...config,
      sha256,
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

function expandAliases(names) {
  return names.flatMap((n) => (n === 'journey' ? JOURNEY_IDS.filter((id) => index.has(id)) : [n]));
}

export function components(names, flavor) {
  const expanded = expandAliases(names);
  const found = new Set();
  for (const id of expanded.includes('all') ? [...index.keys()] : expanded) {
    if (!index.has(id)) throw Error('Unknown primitive ' + id);
    for (const dep of index.get(id).dependencies[flavor]) found.add(dep);
    found.add(id);
  }
  return [...found];
}

function canonicalDomBarrel(ids) {
  return (
    read('registry/dom/index.js')
      .split('\n')
      .filter((line) => ids.some((id) => line.includes("from './" + id + ".js'")))
      .join('\n') + '\n'
  );
}

const REACT_SINGLE_EXPORT_MAP = {
  'panel-shell': ['createPanelShell', 'PanelShell'],
  topbar: ['createTopbar', 'Topbar'],
  colophon: ['createColophon', 'Colophon'],
  button: ['createButton', 'Button'],
  'segmented-control': ['createSegmentedControl', 'SegmentedControl'],
  tabs: ['createTabs', 'Tabs'],
  switch: ['createSwitch', 'Switch'],
  'settings-row': ['createSettingsRow', 'SettingsRow'],
  card: ['createCard', 'Card'],
  'status-indicator': ['createStatusIndicator', 'StatusIndicator'],
  dialog: ['createDialog', 'Dialog'],
  'action-card': ['createActionCard', 'ActionCard', 'countGraphemeUnits'],
  'execution-trace': ['createExecutionTrace', 'ExecutionTrace'],
  'approval-banner': ['createApprovalBanner', 'ApprovalBanner'],
  'revision-controller': ['createRevisionController', 'useRevisionController', true],
  'transaction-gate': ['createTransactionGate', 'useTransactionGate', true],
  'collection-focus': ['createCollectionFocus', 'useCollectionFocus', true],
  'draft-store': ['createDraftStore', 'useDraftStore', true],
  'session-handoff': ['createSessionHandoff', 'useSessionHandoff', true],
};

const REACT_OBJECT_EXPORT_MAP = {
  section: ['createSection'],
  input: ['createInputs'],
  'list-row': ['createListRow'],
  feedback: ['createFeedback'],
  'code-snippet': ['createCodeSnippet', 'maskSecret'],
  tooltip: ['createTooltip'],
};

function buildSubsetReactIndex(ids, barrel) {
  const imports = [];
  const lines = ['export function createDshUiReact(React) {', '  const ui = {};'];
  for (const id of ids) {
    if (REACT_SINGLE_EXPORT_MAP[id]) {
      const [factory, key, isJourney] = REACT_SINGLE_EXPORT_MAP[id];
      const extras = !isJourney && REACT_SINGLE_EXPORT_MAP[id].length > 2 ? [REACT_SINGLE_EXPORT_MAP[id][2]] : [];
      imports.push(`import { ${[factory, ...extras].join(', ')} } from './${id}.js';`);
      lines.push(`  ui.${key} = ${factory}(React);`);
      if (isJourney) lines.push(`  ui.${factory} = ui.${key}.create;`);
      for (const ex of extras) lines.push(`  ui.${ex} = ${ex};`);
    } else if (REACT_OBJECT_EXPORT_MAP[id]) {
      const [factory, ...extras] = REACT_OBJECT_EXPORT_MAP[id];
      imports.push(`import { ${[factory, ...extras].join(', ')} } from './${id}.js';`);
      lines.push(`  Object.assign(ui, ${factory}(React));`);
      for (const ex of extras) lines.push(`  ui.${ex} = ${ex};`);
    }
  }
  lines.push('  return ui;', '}');
  return [...imports, '', ...lines, '', barrel, ''].join('\n');
}

function addIntoTemplate(names, dir, prev, flags) {
  const cfg = settings({ prefix: prev.prefix, flavor: prev.flavor, skin: prev.skin }, prev);
  const domDir = local(dir, 'registry/dom');
  const existingDom = fs.existsSync(domDir)
    ? fs
        .readdirSync(domDir)
        .filter((f) => f.endsWith('.js') && f !== '_dom.js' && f !== 'index.js')
        .map((f) => f.slice(0, -3))
        .filter((id) => index.has(id))
    : [];
  const baseIds = prev.components?.length ? prev.components : [...registry.tasks[0].primitives, ...existingDom];
  const merged = components([...baseIds, ...names], 'dom');
  const allDomIds = ['_dom', ...merged];
  const files = {};
  for (const id of allDomIds) {
    files['registry/dom/' + id + '.js'] = rewritePrefix(read('registry/dom/' + id + '.js'), cfg.prefix);
  }
  files['registry/dom/index.js'] = rewritePrefix(canonicalDomBarrel(allDomIds), cfg.prefix);
  const nextConfig = {
    ...cfg,
    template: prev.template,
    slot: prev.slot,
    ...(prev.entry ? { entry: prev.entry } : {}),
    components: merged,
  };
  const result = materialize(dir, nextConfig, prev, files, flags, { mergeSha: true });
  return {
    ...result,
    uiDir: path.join(dir, 'registry/dom'),
    copied: allDomIds.map((id) => id + '.js'),
  };
}

function install(names, flags) {
  const dir = path.resolve(flags.dir || '.'),
    prev = existing(dir);
  if (prev.template) {
    if (!names.length) throw Error('Use update for a generated template');
    return addIntoTemplate(names, dir, prev, flags);
  }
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
    flavor === 'react'
      ? ids.length === index.size
        ? read('registry/react/index.js') + '\n' + barrel + '\n'
        : ids.length > 0
          ? buildSubsetReactIndex(ids, barrel)
          : barrel + '\n'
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
  const customEntry = prev.entry && prev.entry !== 'tasks/inspector/client.js';
  if (!customEntry) {
    for (const name of ['client.js', 'model.js', 'proposal.js', 'view.js', 'style.css'])
      copy('tasks/inspector/' + name);
  }
  const activeDomIds = components([...registry.tasks[0].primitives, ...(prev.components || [])], 'dom');
  const ids = ['_dom', ...activeDomIds];
  for (const id of ids) copy('registry/dom/' + id + '.js');
  // Keep the canonical re-export order so a fresh rebuild matches the template byte for byte.
  files['registry/dom/index.js'] = rewritePrefix(canonicalDomBarrel(ids), cfg.prefix);
  for (const name of ['preview.html', 'preview-host.js', 'prepare.mjs'])
    copy('tasks/inspector/preview/' + name, name);
  copy('bin/preview-bridge.js', 'preview-bridge.js');
  files['case.json'] = rewritePrefix(JSON.stringify(templateCase(spec.slot), null, 2) + '\n', cfg.prefix);
  const meta = {
    ...cfg,
    template: name,
    slot: spec.slot,
    entry: prev.entry || 'tasks/inspector/client.js',
    ...(prev.components ? { components: activeDomIds } : {}),
  };
  return {
    ...materialize(dir, meta, prev, files, flags, { mergeSha: Boolean(customEntry) }),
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
