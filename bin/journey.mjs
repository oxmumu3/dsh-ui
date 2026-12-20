/**
 * Pre-code journey subtraction contract scaffolder, validator & archetype advisor (`dsh-ui/journey/1`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { JOURNEY_COMMITMENTS, JOURNEY_REASONS, JOURNEY_SLOTS, validateJourney } from '../lib/static-core.mjs';

export const ARCHETYPES = {
  triage: {
    id: 'triage',
    aliases: ['triage-list', 'reading-triage', 'reader'],
    defaultSlot: 'sidebar.right.pane.tab',
    commitment: 'local-reversible',
    summary: '高频阅读、筛选与单键处置（零确认弹窗、移除后焦点连续接续、冷重启读回）',
    visualPrimitives: ['section', 'segmented-control', 'list-row', 'status-indicator', 'button', 'feedback'],
    journeyPrimitives: ['collection-focus', 'draft-store'],
    mandatoryProbes: ['P1.subtraction-census', 'P2.no-phantom-completion', 'P5.focus-dark-and-anti-blind-commit'],
    defaultClaims: [{ match: '已读', authority: 'hostStore', nonClaims: [] }],
  },
  config: {
    id: 'config',
    aliases: ['staged-config', 'settings', 'preferences'],
    defaultSlot: 'settings.section',
    commitment: 'staged-config',
    summary: '偏好与配置管理（读回真实值、未保存草稿关闭不偷生效、失败回滚原值、密钥仅留末四位）',
    visualPrimitives: ['section', 'settings-row', 'switch', 'input', 'button', 'status-indicator', 'feedback'],
    journeyPrimitives: ['draft-store'],
    mandatoryProbes: ['P1.subtraction-census', 'P2.no-phantom-completion', 'P5.focus-dark-and-anti-blind-commit'],
    defaultClaims: [{ match: '偏好已保存', authority: 'hostStore', nonClaims: [] }],
  },
  'co-creation': {
    id: 'co-creation',
    aliases: ['iterative-object', 'workbench', 'plan-card'],
    defaultSlot: 'main',
    commitment: 'staged-config',
    summary: '同一对象原位追问与多版修订（清草稿 != 撤回已确认版本，回滚清空授权，stop/新版本拦截迟到回执）',
    visualPrimitives: ['panel-shell', 'topbar', 'section', 'card', 'input', 'button', 'status-indicator', 'execution-trace'],
    journeyPrimitives: ['revision-controller', 'draft-store', 'transaction-gate'],
    mandatoryProbes: [
      'P1.subtraction-census',
      'P2.no-phantom-completion',
      'P4.no-stale-overwrite',
      'P5.focus-dark-and-anti-blind-commit',
    ],
    defaultClaims: [{ match: '已更新', authority: 'hostStore', nonClaims: ['草稿修改 != 后台已执行'] }],
  },
  handoff: {
    id: 'handoff',
    aliases: ['session-handoff', 'dock', 'board'],
    defaultSlot: 'main',
    commitment: 'session-handoff',
    summary: '跨槽位/宿主会话草稿接力（预填草稿 != 已提交执行，保护已有未发草稿，后台轮询不冲掉写错误）',
    visualPrimitives: ['panel-shell', 'section', 'card', 'list-row', 'button', 'status-indicator'],
    journeyPrimitives: ['session-handoff', 'revision-controller'],
    mandatoryProbes: ['P1.subtraction-census', 'P5.focus-dark-and-anti-blind-commit', 'P6.honest-session-handoff'],
    defaultClaims: [{ match: '已填入会话草稿', authority: 'sessionDraft', nonClaims: ['预填草稿 != 已发送或已执行'] }],
  },
  'external-effect': {
    id: 'external-effect',
    aliases: ['external-side-effect', 'dispatch', 'webhook'],
    defaultSlot: 'actionCards',
    commitment: 'external-side-effect',
    summary: '外部副作用或不可逆执行（范围与后果前置说明、单飞防重、丢回执进 unknown 只读核对、历史卡只读）',
    visualPrimitives: ['action-card', 'approval-banner', 'status-indicator', 'button', 'code-snippet', 'execution-trace'],
    journeyPrimitives: ['transaction-gate', 'revision-controller'],
    mandatoryProbes: [
      'P1.subtraction-census',
      'P2.no-phantom-completion',
      'P3.idempotent-under-uncertainty',
      'P4.no-stale-overwrite',
      'P5.focus-dark-and-anti-blind-commit',
    ],
    defaultClaims: [
      { match: '已提交', authority: 'verifiedReceipt', nonClaims: ['接口受理 != 外部接收方已读'] },
    ],
  },
};

export function findArchetype(raw) {
  if (!raw) return null;
  const key = String(raw).trim().toLowerCase();
  return (
    ARCHETYPES[key] ||
    Object.values(ARCHETYPES).find((a) => a.aliases.includes(key) || a.commitment === key) ||
    null
  );
}

const SLOT_DEFAULT_COMMITMENT = {
  main: 'staged-config',
  'sidebar.right.pane.tab': 'local-reversible',
  actionCards: 'external-side-effect',
  'settings.section': 'staged-config',
  'conversation.input.dock': 'session-handoff',
  none: 'local-reversible',
};

export function scaffoldJourney(flags = {}) {
  const arch = findArchetype(flags.archetype || flags.commitment);
  const slot = flags.slot || arch?.defaultSlot || 'main';
  if (!JOURNEY_SLOTS.includes(slot)) {
    throw Error(`Unknown slot "${slot}". Expected one of: ${JOURNEY_SLOTS.join(', ')}`);
  }
  const commitment = flags.commitment || arch?.commitment || SLOT_DEFAULT_COMMITMENT[slot] || 'local-reversible';
  if (!JOURNEY_COMMITMENTS.includes(commitment)) {
    throw Error(`Unknown commitment "${commitment}". Expected one of: ${JOURNEY_COMMITMENTS.join(', ')}`);
  }
  const matchedArch = arch || findArchetype(commitment) || ARCHETYPES.triage;
  const contract = {
    schema: 'dsh-ui/journey/1',
    slot,
    commitment,
    firstOpen: 'real-or-labeled-sample',
    inheritedContext: ['host.theme', 'host.locale', 'workspace.active'],
    inputs: [],
    dialogs:
      commitment === 'external-side-effect'
        ? []
        : [],
    claims: matchedArch.defaultClaims,
  };
  return {
    contract,
    archetype: matchedArch.id,
    recommendedPrimitives: {
      visual: matchedArch.visualPrimitives,
      journey: matchedArch.journeyPrimitives,
    },
    mandatoryProbes: matchedArch.mandatoryProbes,
    subtractionRules: [
      'Inherit facts already in host/session context; never re-ask workspace, locale, or active session fields.',
      'Open directly to real state or labeled sample items — never a blank setup wall.',
      `Allowed input/dialog reasons: ${JOURNEY_REASONS.join(' | ')}. View filters ([role=radiogroup], [role=tablist]) do not need input entries.`,
      commitment === 'local-reversible'
        ? 'Confirmation modals are HARD-FORBIDDEN on local-reversible actions.'
        : 'Disclose exact target scope and irreversibility before external or destructive commits.',
    ],
  };
}

export function resolveArchetypeContext(archetypeRaw, slotRaw, registry) {
  const arch = findArchetype(archetypeRaw);
  if (!arch) {
    throw Error(
      `Unknown archetype "${archetypeRaw}". Expected one of: ${Object.keys(ARCHETYPES).join(', ')}`,
    );
  }
  const slot = slotRaw || arch.defaultSlot;
  const templates = registry.templates.filter((t) => !slotRaw || [t.slot, t.id].includes(slotRaw));
  const wantedIds = new Set([...arch.visualPrimitives, ...arch.journeyPrimitives]);
  return {
    schema: 'dsh-ui/context/1',
    version: registry.version,
    archetype: arch.id,
    slot,
    commitment: arch.commitment,
    summary: arch.summary,
    journeyContract: scaffoldJourney({ archetype: arch.id, slot, commitment: arch.commitment }).contract,
    templates,
    primitives: registry.primitives.filter((p) => wantedIds.has(p.id)),
    mandatoryProbes: arch.mandatoryProbes,
    verify: 'npx --no-install dsh-ui check . && npx --no-install dsh-ui audit case.json --trust',
    limits: {
      subtractionScope: 'structural-and-context-bound',
      semanticNlu: 'not-tested',
      hostRuntime: 'not-tested',
      humanFirstUse: 'not-tested',
    },
  };
}

export function cmdJourney(positional = [], flags = {}) {
  let targetFile = null;
  if (flags.check === true) {
    targetFile = positional[0] || (fs.existsSync(path.resolve('journey.json')) ? 'journey.json' : null);
    if (!targetFile) throw Error('Expected a journey.json file for --check');
  } else if (typeof flags.check === 'string') {
    targetFile = flags.check;
  } else if (positional[0] && !flags.out) {
    targetFile = positional[0];
  }

  if (targetFile) {
    const abs = path.resolve(String(targetFile));
    if (!fs.existsSync(abs)) throw Error('Journey file not found: ' + targetFile);
    const raw = fs.readFileSync(abs, 'utf8');
    const res = validateJourney(raw, path.basename(abs));
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      /* handled by validateJourney */
    }
    const arch = findArchetype(parsed?.commitment);
    return {
      ...res,
      file: abs,
      recommendedPrimitives: arch ? { visual: arch.visualPrimitives, journey: arch.journeyPrimitives } : null,
      mandatoryProbes: arch?.mandatoryProbes ?? [],
    };
  }

  const built = scaffoldJourney(flags);
  const check = validateJourney(built.contract);
  let writtenTo = null;
  if (flags.out && typeof flags.out === 'string') {
    const outAbs = path.resolve(flags.out);
    if (fs.existsSync(outAbs) && !flags.force && !flags['dry-run']) {
      throw Error('Refusing to overwrite existing journey contract without --force: ' + flags.out);
    }
    if (!flags['dry-run']) {
      if (fs.lstatSync(outAbs, { throwIfNoEntry: false })?.isSymbolicLink()) {
        throw Error('Symlink refused: ' + flags.out);
      }
      fs.mkdirSync(path.dirname(outAbs), { recursive: true });
      fs.writeFileSync(outAbs, JSON.stringify(built.contract, null, 2) + '\n', 'utf8');
    }
    writtenTo = outAbs;
  }
  return {
    ok: check.ok,
    schema: 'dsh-ui/journey/1',
    archetype: built.archetype,
    contract: built.contract,
    recommendedPrimitives: built.recommendedPrimitives,
    mandatoryProbes: built.mandatoryProbes,
    subtractionRules: built.subtractionRules,
    dryRun: !!flags['dry-run'],
    ...(writtenTo ? { writtenTo } : {}),
  };
}
