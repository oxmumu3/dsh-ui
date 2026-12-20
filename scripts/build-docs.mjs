/**
 * Deterministically generates registry.json and QUICK-UI.md (<= 10 KB Creator Mode spec)
 * directly from dsh-ui source files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const PRIMITIVES = [
  {
    id: 'panel-shell',
    layer: 'shell',
    title: 'PanelShell',
    exports: ['PanelShell'],
    role: 'Flex root + owned scroll port + @container host',
  },
  {
    id: 'topbar',
    layer: 'shell',
    title: 'Topbar',
    exports: ['Topbar'],
    role: 'Single-line window-drag chrome + frame clearance',
  },
  {
    id: 'section',
    layer: 'shell',
    title: 'Section / Divider',
    exports: ['Section', 'Divider'],
    role: 'Direct semantic H2 heading (zero eyebrows) + hairline divider',
  },
  {
    id: 'colophon',
    layer: 'shell',
    title: 'Colophon',
    exports: ['Colophon'],
    role: 'Quiet plugin version and repository footer',
  },
  {
    id: 'button',
    layer: 'controls',
    title: 'Button',
    exports: ['Button'],
    role: '2-level specificity CTA + circular icon button + passiveState',
  },
  {
    id: 'segmented-control',
    layer: 'controls',
    title: 'SegmentedControl',
    exports: ['SegmentedControl'],
    role: 'Single-choice switcher replacing button walls',
  },
  {
    id: 'tabs',
    layer: 'controls',
    title: 'Tabs',
    exports: ['Tabs'],
    role: 'ARIA tablist with Left/Right/Home/End keyboard navigation',
  },
  {
    id: 'switch',
    layer: 'controls',
    title: 'Switch',
    exports: ['Switch'],
    role: 'role="switch" + aria-checked + round corner-shape guard',
  },
  {
    id: 'input',
    layer: 'controls',
    title: 'Input / Textarea / SearchField',
    exports: ['Input', 'Textarea', 'SearchField'],
    role: 'Accessible inputs with clear button and kbd hint',
  },
  {
    id: 'settings-row',
    layer: 'controls',
    title: 'SettingsRow',
    exports: ['SettingsRow'],
    role: 'Horizontal setting row stacking cleanly under 420px',
  },
  {
    id: 'card',
    layer: 'surfaces',
    title: 'Card',
    exports: ['Card'],
    role: 'Flat single-surface card (no nested card-in-card cages)',
  },
  {
    id: 'list-row',
    layer: 'surfaces',
    title: 'List / ListRow',
    exports: ['List', 'ListRow'],
    role: 'Uniform scannable row with tabular-nums meta',
  },
  {
    id: 'status-indicator',
    layer: 'surfaces',
    title: 'StatusIndicator',
    exports: ['StatusIndicator'],
    role: '5-state dot + mandatory text label + pulse only on running',
  },
  {
    id: 'dialog',
    layer: 'surfaces',
    title: 'Dialog',
    exports: ['Dialog'],
    role: 'Native top-layer <dialog> with Esc & backdrop dismiss',
  },
  {
    id: 'feedback',
    layer: 'surfaces',
    title: 'Toast / EmptyState / Skeleton',
    exports: ['Toast', 'EmptyState', 'Skeleton'],
    role: 'Single undo-capable feedback layer',
  },
  {
    id: 'action-card',
    layer: 'ai-workbench',
    title: 'ActionCard',
    exports: ['ActionCard', 'countGraphemeUnits'],
    role: 'Conversation turn-tail decision card with CJK folding',
  },
  {
    id: 'execution-trace',
    layer: 'ai-workbench',
    title: 'ExecutionTrace',
    exports: ['ExecutionTrace'],
    role: 'Collapsible agent/tool execution chain',
  },
  {
    id: 'approval-banner',
    layer: 'ai-workbench',
    title: 'ApprovalBanner',
    exports: ['ApprovalBanner'],
    role: 'Explicit reversibility & scope confirmation banner',
  },
  {
    id: 'code-snippet',
    layer: 'ai-workbench',
    title: 'CodeSnippet / KeyValueList',
    exports: ['CodeSnippet', 'KeyValueList', 'maskSecret'],
    role: 'Host code font block, one-click copy, secret masking',
  },
  {
    id: 'tooltip',
    layer: 'ai-workbench',
    title: 'Tooltip / Kbd',
    exports: ['Tooltip', 'Kbd'],
    role: 'Token-mapped tooltip and shortcut keycaps',
  },
];

export const TEMPLATES = [
  {
    id: 'main-workbench',
    slot: 'main',
    summary: '在主面板对照旧目录和新目录，确认后修改示例数据',
  },
  {
    id: 'rightbar-inspector',
    slot: 'sidebar.right.pane.tab',
    summary: '在右侧窄栏筛选冲突并核对修改结果',
  },
  {
    id: 'action-card',
    slot: 'actionCards',
    summary: '在会话中记录检查决定，独立模板不会修改文件',
  },
  {
    id: 'settings-section',
    slot: 'settings.section',
    summary: '保存只看异常的偏好，保存失败时保留原设置',
  },
];

export function buildDocs({ write = true } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const tokenJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'tokens/tokens.json'), 'utf8'));

  const registry = {
    name: pkg.name,
    version: pkg.version,
    license: pkg.license,
    hostContractVersion: tokenJson.hostContractVersion,
    tasks: [
      {
        id: 'inspector',
        slots: TEMPLATES.map((t) => t.slot),
        entry: 'tasks/inspector/view.js',
        model: 'tasks/inspector/model.js',
        primitives: [
          'button',
          'segmented-control',
          'status-indicator',
          'execution-trace',
          'settings-row',
          'switch',
        ],
        fixtures: ['none', 'offline', 'lost', 'conflict'],
        acceptance: 'case.json',
        demoOnly: 'docs/inspector.case.json',
        requires: ['inspect', 'apply(id,expected)', 'lookup(id) for recovery'],
        widths: [300, 320, 399, 400, 480, 560, 719, 720, 1080],
        steps: ['筛选异常后仅保留冲突', '核对所改对象与新旧值', '回执丢失后只读核对', '完成后不再提供提交'],
      },
    ],
    flavors: ['react', 'dom'],
    tokensFile: 'tokens/dsh-tokens.css',
    stylesFile: 'styles/dsh-ui.css',
    primitives: PRIMITIVES.map((p) => ({
      ...p,
      dependencies: { react: [], dom: p.id === 'execution-trace' ? ['status-indicator'] : [] },
      factories: Object.fromEntries(
        ['dom', 'react'].map((flavor) => [
          flavor,
          [
            ...fs
              .readFileSync(path.join(ROOT, 'registry', flavor, p.id + '.js'), 'utf8')
              .matchAll(/export function (\w+)/g),
          ].map((m) => m[1]),
        ]),
      ),
      reactFile: `registry/react/${p.id}.js`,
      domFile: `registry/dom/${p.id}.js`,
    })),
    templates: TEMPLATES.map((t) => ({
      ...t,
      files: [
        'DESIGN.md',
        'client.js',
        'cordis.patch.yml',
        'index.js',
        'package.json',
        'locale/zh.json',
        'locale/en.json',
      ],
      dir: `templates/${t.id}`,
    })),
  };

  const quickUi = [
    '# dsh-ui ' + pkg.version + ' · 创造模式速读',
    '在源码目录用 node bin/dsh-ui.mjs，已装本地包则用 npx --no-install dsh-ui。先 context inspector --slot main。',
    '用 template main-workbench ./sample --dry-run 查看将写入的文件。新建用 template，已有插件用 init --prefix myp --flavor dom 再 add execution-trace。不要覆盖本地修改。',
    '在 Host 的 window.__ModuleLoader__.load 工厂内 require("react")，勿打包 React 或导入私有宿主 UI。注册随 ctx.effect 回收。检查真实 SDK 的槽位和入口。',
    '使用 src-ui/index.js 中的实际导出。React 工厂接收共享 React，DOM 工厂直接收参数。加载 tokens 和 ui 两份 CSS，最外层加对应前缀的 root 类。',
    '遵循 body[data-ds-dark-theme]、--dsw-alias-*、宿主字号和窗口留白。按容器布局。圆点和胶囊加 corner-shape: round。键盘移动选择也移动焦点。弹窗用 showModal。',
    '对象、后果、唯一主动作优先。文案允许换行，图标有可访问名称，状态带文字。等待时禁用重复操作。不要虚构撤回、复制成功或完成。',
    '宿主负责权限和幂等。未确认时保留操作 ID 并读回，禁止自动重写。处理 decision 和失效卡片。示例数据要明确标注。',
    '先 check <dir>。可信任的本地页面用 scan index.html --trust 查宽窄/明暗/对比度，有交互用例再用 audit case.json --trust 按失败步骤最小修复并复跑。未跑宿主或交互时显式报告。',
    '生成的模板内含 tasks/inspector 源码与 case.json。按生成目录 DESIGN.md 说明安装开发依赖。在生成目录运行 node prepare.mjs，再 audit case.json --trust。核对 rows[].resources 中 client.js 的 SHA-256。docs/inspector.case.json 仅验上游演示。',
    '## 任务',
    ...registry.tasks.map((t) => [t.id, t.entry, t.acceptance, t.steps.join(' → ')].join(' · ')),
    '## 模板',
    ...TEMPLATES.map((t) => '- ' + t.id + ' · ' + t.slot + ' · ' + t.summary),
    '## 实际导出（React / DOM）',
    ...registry.primitives.map(
      (p) => '- ' + p.id + ' · ' + p.factories.react.join(', ') + ' / ' + p.factories.dom.join(', '),
    ),
    '',
  ].join('\n');
  if (Buffer.byteLength(quickUi) > 10240) throw Error('QUICK-UI.md exceeded 10 KiB');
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
  console.log(
    JSON.stringify({ ok: true, quickUiBytes: res.quickUiBytes, registryBytes: res.registryBytes }),
  );
}
