/**
 * Deterministically generates registry.json and QUICK-UI.md (<= 10 KB Creator Mode spec)
 * directly from dsh-ui source files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const PRIMITIVES = [
  { id: 'panel-shell', layer: 'shell', title: 'PanelShell', exports: ['PanelShell'], role: 'Flex root + owned scroll port + @container host' },
  { id: 'topbar', layer: 'shell', title: 'Topbar', exports: ['Topbar'], role: 'Single-line window-drag chrome + frame clearance' },
  { id: 'section', layer: 'shell', title: 'Section / Divider', exports: ['Section', 'Divider'], role: 'Direct semantic H2 heading (zero eyebrows) + hairline divider' },
  { id: 'colophon', layer: 'shell', title: 'Colophon', exports: ['Colophon'], role: 'Quiet plugin version and repository footer' },
  { id: 'button', layer: 'controls', title: 'Button', exports: ['Button'], role: '2-level specificity CTA + circular icon button + passiveState' },
  { id: 'segmented-control', layer: 'controls', title: 'SegmentedControl', exports: ['SegmentedControl'], role: 'Single-choice switcher replacing button walls' },
  { id: 'tabs', layer: 'controls', title: 'Tabs', exports: ['Tabs'], role: 'ARIA tablist with Left/Right/Home/End keyboard navigation' },
  { id: 'switch', layer: 'controls', title: 'Switch', exports: ['Switch'], role: 'role="switch" + aria-checked + round corner-shape guard' },
  { id: 'input', layer: 'controls', title: 'Input / Textarea / SearchField', exports: ['Input', 'Textarea', 'SearchField'], role: 'Accessible inputs with clear button and kbd hint' },
  { id: 'settings-row', layer: 'controls', title: 'SettingsRow', exports: ['SettingsRow'], role: 'Horizontal setting row stacking cleanly under 420px' },
  { id: 'card', layer: 'surfaces', title: 'Card', exports: ['Card'], role: 'Flat single-surface card (no nested card-in-card cages)' },
  { id: 'list-row', layer: 'surfaces', title: 'List / ListRow', exports: ['List', 'ListRow'], role: 'Uniform scannable row with tabular-nums meta' },
  { id: 'status-indicator', layer: 'surfaces', title: 'StatusIndicator', exports: ['StatusIndicator'], role: '5-state dot + mandatory text label + pulse only on running' },
  { id: 'dialog', layer: 'surfaces', title: 'Dialog', exports: ['Dialog'], role: 'Native top-layer <dialog> with Esc & backdrop dismiss' },
  { id: 'feedback', layer: 'surfaces', title: 'Toast / EmptyState / Skeleton', exports: ['Toast', 'EmptyState', 'Skeleton'], role: 'Single undo-capable feedback layer' },
  { id: 'action-card', layer: 'ai-workbench', title: 'ActionCard', exports: ['ActionCard', 'countGraphemeUnits'], role: 'Conversation turn-tail decision card with CJK folding' },
  { id: 'execution-trace', layer: 'ai-workbench', title: 'ExecutionTrace', exports: ['ExecutionTrace'], role: 'Collapsible agent/tool execution chain' },
  { id: 'approval-banner', layer: 'ai-workbench', title: 'ApprovalBanner', exports: ['ApprovalBanner'], role: 'Explicit reversibility & scope confirmation banner' },
  { id: 'code-snippet', layer: 'ai-workbench', title: 'CodeSnippet / KeyValueList', exports: ['CodeSnippet', 'KeyValueList', 'maskSecret'], role: 'Host code font block, one-click copy, secret masking' },
  { id: 'tooltip', layer: 'ai-workbench', title: 'Tooltip / Kbd', exports: ['Tooltip', 'Kbd'], role: 'Token-mapped tooltip and shortcut keycaps' },
];

export const TEMPLATES = [
  { id: 'main-workbench', slot: 'main', summary: 'Full main-content plugin panel with Topbar, Tabs, List, Settings & Dialog' },
  { id: 'rightbar-inspector', slot: 'sidebar.right.pane.tab', summary: 'Narrow 300-480px split-pane inspector with SegmentedControl & ExecutionTrace' },
  { id: 'action-card', slot: 'actionCards', summary: 'Conversation turn-tail card registered via ctx.actionCards.register' },
  { id: 'settings-section', slot: 'settings.section', summary: 'Host Settings section with Switch, SegmentedControl & masked secret' },
];

export function buildDocs({ write = true } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const tokenJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'tokens/tokens.json'), 'utf8'));

  const registry = {
    name: pkg.name,
    version: pkg.version,
    license: pkg.license,
    hostContractVersion: tokenJson.hostContractVersion,
    flavors: ['react', 'dom'],
    tokensFile: 'tokens/dsh-tokens.css',
    stylesFile: 'styles/dsh-ui.css',
    primitives: PRIMITIVES.map((p) => ({
      ...p,
      reactFile: `registry/react/${p.id}.js`,
      domFile: `registry/dom/${p.id}.js`,
    })),
    templates: TEMPLATES.map((t) => ({
      ...t,
      dir: `templates/${t.id}`,
    })),
  };

  const quickUi = [
    '# DSH UI Quick Spec (Creator Mode · QUICK-UI.md)',
    '',
    'Target: DeepSeek Harness (DSH) Electron/Web plugin UIs. Zero-dependency, host-native, anti-slop.',
    'Copy sources into your plugin (`npx @oxmumu3/dsh-ui init --prefix <yourprefix>`) rather than bundling bloated third-party UI kits or importing unstable private host UI packages.',
    '',
    '## 7 Non-Negotiable DSH Rules',
    '1. **Never import private host UI packages** (`@deepseek-ai/dsh-client-ui-primitives`). Copy source primitives and prefix classes (`.<p>-btn`).',
    '2. **Share Host React**: Use `const React = require(\'react\'); const h = React.createElement;` inside `window.__ModuleLoader__.load`. Never bundle a duplicate `react`.',
    '3. **Tokens only (Light + Dark parity)**: Map exclusively to `--dsw-alias-*` via `tokens/dsh-tokens.css`. Support `body[data-ds-dark-theme]` and `[data-theme="dark"]`. Zero raw `#hex` in views.',
    '4. **Split-pane `@container` responsiveness**: Put `container-type: inline-size` on root panel; write `@container (max-width: 640px / 420px)` — NEVER `@media (max-width)` (window width breaks split panes).',
    '5. **DSH `0.2.3+` Squircle guard (`corner-shape: round`)**: Host sets `corner-shape: superellipse(1.5)` globally. Always pair `border-radius: 50%` or `999px` on dots, icon buttons, and switches with `corner-shape: round`.',
    '6. **2-Level Button Specificity**: Style buttons with two classes (e.g. `.dui-btn.dui-btn--base`) so global `button { padding: 0 }` resets never crush button geometry.',
    '7. **Zero AI Slop & Owned Scroll**: Direct `<h2>` titles (no uppercase eyebrow kickers or decorative pills), `SegmentedControl` instead of button walls, pulse ONLY on `running` status dots with mandatory text labels, native `<dialog>`, and NO `<iframe` or duplicate chat composer in main slots.',
    '',
    '## Key Host Tokens (`--dsw-alias-*`)',
    ...Object.entries(tokenJson.tokens).map(
      ([k, v]) => `- \`${v.cssVar}\` -> \`${v.hostVar}\` (light \`${v.light}\`, dark \`${v.dark}\`): ${v.role}`
    ),
    '',
    '## 20 Primitives (`registry/react/*.js` & `registry/dom/*.js`)',
    ...PRIMITIVES.map((p) => `- \`${p.id}\` (${p.layer}): ${p.exports.join(', ')} — ${p.role}`),
    '',
    '## 4 Drop-In Slot Templates (`templates/*`)',
    ...TEMPLATES.map((t) => `- \`${t.id}\` (slot \`${t.slot}\`): ${t.summary}`),
    '',
    '## CLI & Self-Check',
    '- `npx @oxmumu3/dsh-ui init --prefix myp --flavor react`',
    '- `npx @oxmumu3/dsh-ui add button card list-row dialog --prefix myp`',
    '- `npx @oxmumu3/dsh-ui template main-workbench ./my-plugin --prefix myp`',
    '- `npx @oxmumu3/dsh-ui check ./my-plugin` (catches private host imports, raw hex, `@media` width queries, `transition: all`, missing `corner-shape: round`, iframes, decorative slop)',
    '',
  ].join('\n');

  if (write) {
    fs.writeFileSync(path.join(ROOT, 'registry.json'), JSON.stringify(registry, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(ROOT, 'QUICK-UI.md'), quickUi, 'utf8');
  }

  return {
    registry,
    quickUiBytes: Buffer.byteLength(quickUi, 'utf8'),
    registryBytes: Buffer.byteLength(JSON.stringify(registry, null, 2) + '\n', 'utf8'),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = buildDocs({ write: true });
  console.log(JSON.stringify({ ok: true, quickUiBytes: res.quickUiBytes, registryBytes: res.registryBytes }));
}
