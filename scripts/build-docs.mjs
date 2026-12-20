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
    role: 'Native top-layer <dialog> with Esc, pointer-origin guard & focus restore',
  },
  {
    id: 'feedback',
    layer: 'surfaces',
    title: 'Toast / EmptyState / Skeleton',
    exports: ['Toast', 'EmptyState', 'Skeleton'],
    role: 'Panel-anchored undo-capable feedback layer',
  },
  {
    id: 'action-card',
    layer: 'ai-workbench',
    title: 'ActionCard',
    exports: ['ActionCard', 'countGraphemeUnits'],
    role: 'Conversation turn-tail decision card with CJK folding & loading lock',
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
  {
    id: 'revision-controller',
    layer: 'journey',
    title: 'RevisionController',
    exports: ['createRevisionController', 'useRevisionController'],
    role: 'Headless monotonic object revision (v1->v2) & abort-epoch fence against stale overwrites',
  },
  {
    id: 'transaction-gate',
    layer: 'journey',
    title: 'TransactionGate',
    exports: ['createTransactionGate', 'useTransactionGate'],
    role: 'Headless 5-state effect certainty lattice (idle/running/confirmed/unknown/failed) & single-flight lock',
  },
  {
    id: 'collection-focus',
    layer: 'journey',
    title: 'CollectionFocus',
    exports: ['createCollectionFocus', 'useCollectionFocus'],
    role: 'Headless pre-exit index capture & deterministic focus handoff when list items filter out',
  },
  {
    id: 'draft-store',
    layer: 'journey',
    title: 'DraftStore',
    exports: ['createDraftStore', 'useDraftStore'],
    role: 'Headless authoritative readback, dirty-draft isolation & draft-clear vs committed-undo split',
  },
  {
    id: 'session-handoff',
    layer: 'journey',
    title: 'SessionHandoff',
    exports: ['createSessionHandoff', 'useSessionHandoff'],
    role: 'Headless host-session draft protection (prefilled != executed) & poll/mutation error isolation',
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

export const SLOT_DEFAULTS = {
  main: {
    commitment: 'staged-config',
    primitives: ['panel-shell', 'topbar', 'section', 'card', 'list-row', 'button', 'segmented-control', 'status-indicator', 'feedback'],
    journeyPrimitives: ['revision-controller', 'transaction-gate', 'draft-store'],
    widths: [320, 680, 760, 1080],
    heights: [900, 565],
  },
  'sidebar.right.pane.tab': {
    commitment: 'local-reversible',
    primitives: ['section', 'segmented-control', 'list-row', 'status-indicator', 'button', 'feedback'],
    journeyPrimitives: ['collection-focus', 'draft-store'],
    widths: [300, 320, 400],
    heights: [900, 565],
  },
  actionCards: {
    commitment: 'external-side-effect',
    primitives: ['action-card', 'approval-banner', 'status-indicator', 'button', 'code-snippet'],
    journeyPrimitives: ['transaction-gate', 'revision-controller'],
    widths: [320, 480],
    heights: [900, 565],
  },
  'settings.section': {
    commitment: 'staged-config',
    primitives: ['section', 'settings-row', 'switch', 'input', 'button', 'status-indicator', 'feedback'],
    journeyPrimitives: ['draft-store'],
    widths: [320, 560],
    heights: [900, 565],
  },
  'conversation.input.dock': {
    commitment: 'session-handoff',
    primitives: ['status-indicator', 'button', 'tooltip'],
    journeyPrimitives: ['session-handoff', 'revision-controller'],
    widths: [320, 680],
    heights: [565],
  },
};

export function buildDocs({ write = true } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const tokenJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'tokens/tokens.json'), 'utf8'));

  const registry = {
    name: pkg.name,
    version: pkg.version,
    license: pkg.license,
    hostContractVersion: tokenJson.hostContractVersion,
    slotDefaults: SLOT_DEFAULTS,
    tasks: [
      {
        id: 'inspector',
        slots: TEMPLATES.map((t) => t.slot),
        commitment: 'external-side-effect',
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
      {
        id: 'reading-triage',
        slots: ['sidebar.right.pane.tab'],
        commitment: 'local-reversible',
        entry: 'tasks/reading-triage/view.js',
        model: 'tasks/reading-triage/model.js',
        journey: 'tasks/reading-triage/journey.json',
        primitives: [
          'section',
          'segmented-control',
          'list-row',
          'status-indicator',
          'button',
          'feedback',
          'collection-focus',
          'draft-store',
        ],
        fixtures: ['none', 'write-error', 'reload'],
        acceptance: 'tasks/reading-triage/case.json',
        requires: ['readItems() from hostStore', 'markRead(id) with storage readback'],
        widths: [300, 320, 400],
        steps: [
          '默认直达未读列表（零确认弹窗、零保存按钮）',
          '按回车标为已读后焦点自动落到下一条或空态入口',
          '写入失败原位保留未读与焦点',
          '冷重启读回已读状态',
        ],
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
    '在源码目录用 node bin/dsh-ui.mjs，已装本地包用 npx --no-install dsh-ui。写界面前先跑 journey --slot <slot> --commitment <level> --out journey.json 做减法，或用 context --archetype <triage|config|co-creation|handoff|external-effect> --slot <slot>。',
    '新建用 template <id> ./sample，生成的模板内可直接 add <ids...|journey> 增量取用原语；自定义目录可改 dsh-ui.config.json 的 entry。已有插件用 init --prefix myp --flavor dom|react 再 add journey button。不覆盖本地修改。',
    '在 Host 的 window.__ModuleLoader__.load 工厂内 require("react")，勿打包 React 或导入私有宿主 UI。注册随 ctx.effect 回收。样式遵循 body[data-ds-dark-theme]、--dsw-alias-*、@container 与 corner-shape: round。弹窗用 showModal。',
    '写界面前四条旅程铁律：① 宿主/会话已有上下文自动继承，严禁空白配置墙或反问已知参数；② local-reversible（如标已读/筛选/常规批更）零确认弹窗，列表项移除后焦点自动交接到下一项或空态按钮（禁跌落 body）；③ staged-config / 改口方案在同一对象 ID 上递增 rev，区分「清草稿」与「撤回已确认版本」（回滚不继承执行授权），stop/新 rev 拦截迟到回执；④ external-side-effect / session-handoff 严禁乐观谎报（预填草稿 != 已执行，保护用户已有未发草稿；回执丢失进 unknown 只读核对、禁盲目重发；轮询报错与写操作报错分通道隔离）。',
    '5 个可选零依赖旅程原语（dsh-ui add journey，亦可用自有状态管理参加黑盒验收）：revision-controller（rev+AbortFence）、transaction-gate（5 态回执锁）、collection-focus（移除前索引锚定焦点）、draft-store（读回验真+草稿/已提交分离）、session-handoff（会话预填保护+双错误通道）。',
    '分层验证：check <dir> 毫秒级纯静态与 journey.json 校验；scan index.html --trust 查 5 宽×明暗对比度/无障碍名（双滚动、多输入框、省略号归入 review[] 不误杀）；audit case.json --trust 执行行为断言，并在 2.7 旅程模式下自动注入冷重载读回（禁裸 localStorage 假持久化）、写失败回滚、0ms 双击幂等、丢回执冻结、迟到 v1 拦截、565px 防盲点确认与交互后暗色对比度检查。未测真实宿主/大模型语义/真人首用时显式报告 not-tested。',
    '生成模板在目录内运行 node prepare.mjs，再 audit case.json --trust，核对 clientHash 与 rows[].resources["client.js"]。docs/inspector.case.json 仅验上游演示。',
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
