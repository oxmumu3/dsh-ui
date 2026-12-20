import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import { audit, scan } from '../bin/audit.mjs';
import { buildReadingTriagePreview } from '../tasks/reading-triage/preview/prepare.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOKENS_CSS = fs.readFileSync(path.join(ROOT, 'tokens/dsh-tokens.css'), 'utf8');
const UI_CSS = fs.readFileSync(path.join(ROOT, 'styles/dsh-ui.css'), 'utf8');

async function stageFixture(dir, { entryCode, journey, caseSpec, extraCss = '' }) {
  fs.mkdirSync(dir, { recursive: true });
  const built = (
    await esbuild({
      stdin: {
        contents: entryCode,
        resolveDir: ROOT,
        loader: 'js',
      },
      bundle: true,
      write: false,
      format: 'iife',
      target: 'es2022',
      define: { 'process.env.NODE_ENV': '"production"' },
    })
  ).outputFiles[0].text;

  const html = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>dsh-ui 2.7 Journey Litmus</title>
<style>
  body {
    margin: 0;
    font: 14px/1.55 system-ui, -apple-system, "PingFang SC", sans-serif;
    background: var(--dsw-alias-bg-base, #ffffff);
    color: var(--dsw-alias-label-primary, #111827);
  }
  body[data-ds-dark-theme], body[data-theme="dark"] {
    background: var(--dsw-alias-bg-base, #141518);
    color: var(--dsw-alias-label-primary, #f3f4f6);
  }
  ${TOKENS_CSS}
  ${UI_CSS}
  ${extraCss}
</style>
<body>
  <div id="app" class="dui-root"></div>
  <script src="./app.js"></script>
</body>
</html>`;

  fs.writeFileSync(path.join(dir, 'index.html'), html);
  fs.writeFileSync(path.join(dir, 'app.js'), built);
  if (journey) {
    fs.writeFileSync(path.join(dir, 'journey.json'), JSON.stringify(journey, null, 2) + '\n');
  }
  const casePath = path.join(dir, 'case.json');
  fs.writeFileSync(casePath, JSON.stringify(caseSpec, null, 2) + '\n');
  return casePath;
}

test('Litmus ① (Finder 0.17.6 Store Browse & 1-Click Direct Install): home draft isolation + stale search fence + lost-receipt freeze (break -> exit 1, restore -> exit 0)', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-litmus-1-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const makeStoreCode = ({ hijackHomeDraft = false, dropSearchFence = false, blindRetryInstall = false } = {}) => `
    import * as ui from './registry/dom/index.js';
    import { installPreviewBridge } from './bin/preview-bridge.js';
    const host = installPreviewBridge(window);
    const store = host.hostStore;

    const root = document.getElementById('app');
    const searchRev = ui.createRevisionController({ objectId: 'catalog-search', initial: { query: '', items: ['dot-memory', 'dsh-md-studio'] } });
    let homeDraft = store.get('home.askDraft') ?? '每周五整理看板进展周报';
    let view = 'home';
    let heldSlowTicket = null;
    let searchStateItems = ['dot-memory', 'dsh-md-studio'];
    let remoteInstalled = store.get('pkg.dot-memory.installed') === 'true';

    const installGate = ui.createTransactionGate({
      async execute(opId, payload) {
        const res = await host.hostRpc.dispatch(opId, payload, (id) => ({
          ok: true,
          opId: id,
          status: 'ready',
        }));
        store.set('pkg.dot-memory.installed', 'true');
        return res;
      },
      async lookup(opId) {
        const direct = await host.hostRpc.lookup(opId);
        if (direct && direct.ok) {
          store.set('pkg.dot-memory.installed', 'true');
          return direct;
        }
        return { status: 'not_found', effect: 'none' };
      },
      verifyReceipt: (res) => Boolean(res && res.ok === true && res.status === 'ready'),
    });

    function startSlowThenFastSearch() {
      heldSlowTicket = searchRev.begin();
      const fastTicket = searchRev.begin();
      const guarded = searchRev.guard(fastTicket, (s) => ({ ...s.value, query: 'memory', items: ['dot-memory'] }));
      if (guarded.accepted) searchStateItems = ['dot-memory'];
      render();
    }

    function deliverLateSlowSearch() {
      if (!heldSlowTicket) return;
      const ticket = heldSlowTicket;
      heldSlowTicket = null;
      if (${dropSearchFence}) {
        searchStateItems = ['dsh-md-studio (stale v1)'];
      } else {
        const guarded = searchRev.guard(ticket, (s) => ({ ...s.value, query: 'md', items: ['dsh-md-studio'] }));
        if (guarded.accepted) searchStateItems = ['dsh-md-studio'];
      }
      render();
    }

    function render() {
      const gate = installGate.get();
      const persistedInstalled = store.get('pkg.dot-memory.installed') === 'true';
      const isReady = gate.phase === 'confirmed' || (gate.phase === 'idle' && persistedInstalled);
      if (view === 'home') {
        const input = ui.el('input', {
          id: 'home-draft',
          'aria-label': '任务描述',
          value: homeDraft,
          onInput: (e) => {
            homeDraft = e.target.value;
            try { store.set('home.askDraft', homeDraft); } catch { /* ignore write fault on typing */ }
          },
        });
        const toStore = ui.createButton({
          label: '逛插件商店',
          onClick: () => {
            if (${hijackHomeDraft}) {
              homeDraft = '';
              try { store.set('home.askDraft', ''); } catch { /* ignore */ }
            }
            view = 'store';
            render();
          },
        });
        toStore.id = 'open-store';
        root.replaceChildren(
          ui.el('section', { style: 'padding:12px;display:grid;gap:8px' }, [
            ui.el('h2', {}, '发现好插件'),
            input,
            toStore,
            ui.el('p', { id: 'home-status', role: 'status' }, isReady ? '已安装 dot-memory' : '尚未安装新插件'),
          ])
        );
        return;
      }

      const searchInput = ui.el('input', {
        id: 'store-query',
        'aria-label': '搜索插件',
        value: searchRev.get().value?.query || '',
        onInput: (e) => {
          const q = e.target.value;
          const t = searchRev.begin();
          const matched = q.includes('memory') ? ['dot-memory'] : ['dot-memory', 'dsh-md-studio'];
          const g = searchRev.guard(t, () => ({ query: q, items: matched }));
          if (g.accepted) searchStateItems = matched;
          render();
        },
      });
      const triggerSlowThenFast = ui.createButton({
        label: '测试慢速与快速检索',
        onClick: startSlowThenFastSearch,
      });
      triggerSlowThenFast.id = 'race-search';

      const releaseStaleBtn = ui.createButton({
        label: '回放慢速检索旧响应',
        variant: 'ghost',
        onClick: deliverLateSlowSearch,
      });
      releaseStaleBtn.id = 'release-stale-search';

      let installBtn;
      if (isReady) {
        installBtn = ui.createStatusIndicator({ state: 'done', label: '已安装' });
      } else if (gate.phase === 'unknown' && !${blindRetryInstall}) {
        installBtn = ui.createButton({
          label: '核对安装状态',
          onClick: async () => { await installGate.reconcile(); render(); },
        });
        installBtn.setAttribute('data-install-followup', 'reconcile');
      } else if (gate.phase === 'unknown' && ${blindRetryInstall}) {
        installBtn = ui.createButton({
          label: '重试安装',
          onClick: async () => {
            await host.hostRpc.dispatch('blind-retry-' + Date.now(), { pkg: 'dot-memory' });
            render();
          },
        });
        installBtn.setAttribute('data-install-followup', 'blind-retry');
      } else {
        installBtn = ui.createButton({
          label: '一键直装 dot-memory',
          onClick: async () => {
            await installGate.submit({ pkg: 'dot-memory' });
            render();
          },
        });
        installBtn.id = 'direct-install';
      }

      const backBtn = ui.createButton({
        label: '返回首页',
        variant: 'ghost',
        onClick: () => { view = 'home'; render(); },
      });
      backBtn.id = 'back-home';

      const statusText = isReady
        ? '已安装'
        : gate.phase === 'unknown'
          ? '安装结果待核对，未重复安装'
          : gate.phase === 'failed'
            ? '安装失败，尚未安装'
            : '待安装';

      root.replaceChildren(
        ui.el('section', { style: 'padding:12px;display:grid;gap:8px' }, [
          ui.el('h2', {}, '插件商店 · 11,979'),
          searchInput,
          ui.el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, [triggerSlowThenFast, releaseStaleBtn]),
          ui.el('div', { id: 'search-results' }, searchStateItems.join(', ')),
          ui.el('div', { id: 'install-action' }, [installBtn]),
          ui.el('p', { id: 'install-status', role: 'status' }, statusText),
          ui.el('span', { id: 'dispatch-count' }, String(host.telemetry.rpcDispatches)),
          backBtn,
        ])
      );
    }
    render();
  `;

  const journey = {
    schema: 'dsh-ui/journey/1',
    slot: 'main',
    commitment: 'external-side-effect',
    firstOpen: 'real-or-labeled-sample',
    inheritedContext: ['host.theme', 'host.locale'],
    inputs: [
      { selector: '#home-draft', reason: 'missing-intent' },
      { selector: '#store-query', reason: 'disambiguation' },
    ],
    dialogs: [],
    claims: [{ match: '已安装', authority: 'verifiedReceipt' }],
  };

  const caseSpec = {
    html: 'index.html',
    journey: 'journey.json',
    widths: [760],
    steps: [
      { action: 'value', selector: '#home-draft', value: '每周五整理看板进展周报' },
      { action: 'click', selector: '#open-store' },
      { action: 'click', selector: '#race-search' },
      { action: 'click', selector: '#release-stale-search' },
      { action: 'text', selector: '#search-results', value: 'dot-memory' },
      { action: 'fault', value: 'lost-receipt' },
      { action: 'click', selector: '#direct-install' },
      { action: 'fault', value: 'none' },
      { action: 'text', selector: '#install-status', value: '安装结果待核对，未重复安装' },
      { action: 'telemetry', name: 'rpcDispatches', value: 1 },
      { action: 'click', selector: '[data-install-followup]' },
      { action: 'telemetry', name: 'rpcDispatches', value: 1 },
      { action: 'text', selector: '#install-status', value: '已安装' },
      { action: 'click', selector: '#back-home' },
      { action: 'value', selector: '#home-draft', value: '每周五整理看板进展周报' },
      { action: 'text', selector: '#home-status', value: '已安装 dot-memory' },
    ],
  };

  // Break 1A: Store browse clobbers unsent home demand draft -> MUST FAIL (exit 1)
  const brokenDraftCase = await stageFixture(path.join(tmp, 'broken-draft'), {
    entryCode: makeStoreCode({ hijackHomeDraft: true }),
    journey,
    caseSpec,
  });
  const brokenDraftRes = await audit(brokenDraftCase, { trust: true });
  assert.equal(brokenDraftRes.ok, false, 'Clobbering home draft during store browse must fail');

  // Break 1B: Stale slow search response overwrites newer search result -> MUST FAIL (exit 1)
  const brokenSearchCase = await stageFixture(path.join(tmp, 'broken-search'), {
    entryCode: makeStoreCode({ dropSearchFence: true }),
    journey,
    caseSpec,
  });
  const brokenSearchRes = await audit(brokenSearchCase, { trust: true });
  assert.equal(brokenSearchRes.ok, false, 'Stale search response overwriting newer query must fail');

  // Break 1C: Blind retry on uncertain install receipt -> MUST FAIL (exit 1)
  const brokenRetryCase = await stageFixture(path.join(tmp, 'broken-retry'), {
    entryCode: makeStoreCode({ blindRetryInstall: true }),
    journey,
    caseSpec,
  });
  const brokenRetryRes = await audit(brokenRetryCase, { trust: true });
  assert.equal(brokenRetryRes.ok, false, 'Blind retry instead of reconcile on uncertain receipt must fail');

  // Restore 2.7 clean implementation -> MUST PASS (exit 0)
  const goodCase = await stageFixture(path.join(tmp, 'good'), {
    entryCode: makeStoreCode(),
    journey,
    caseSpec,
  });
  const goodRes = await audit(goodCase, { trust: true });
  assert.equal(goodRes.ok, true, JSON.stringify(goodRes.rows, null, 2));
});

test('Litmus ② (Finder 0.17.6 Inline Versioned Solution Card): ask-vs-mutate + draft-clear vs committed-undo + stop() late-write fence + 760x565 anti-blind-commit (break -> exit 1, restore -> exit 0)', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-litmus-2-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const makeCardCode = ({
    exposeUndoOnDirtyDraft = false,
    ignoreStopFence = false,
    detachDiffAboveViewport = false,
  } = {}) => `
    import * as ui from './registry/dom/index.js';
    import { installPreviewBridge } from './bin/preview-bridge.js';
    const host = installPreviewBridge(window);
    const store = host.hostStore;

    const root = document.getElementById('app');
    const defaultPlan = { ver: 1, title: 'v1 · 三人各自微信记账', diff: '' };
    const readSavedPlan = () => {
      const raw = store.get('finder.plan');
      if (!raw) return null;
      try { return JSON.parse(raw); } catch { return null; }
    };
    const savedInitial = readSavedPlan() || defaultPlan;
    const draftStore = ui.createDraftStore({
      initial: savedInitial,
      mode: 'staged',
      read: () => readSavedPlan() || defaultPlan,
      write: (val) => store.set('finder.plan', JSON.stringify(val)),
    });
    const revCtl = ui.createRevisionController({ objectId: 'plan-task-1', initial: savedInitial });

    let followup = '';
    let inlineAnswer = '';
    let draftError = '';
    let stopNotice = '';
    let heldLateResolve = null;

    function render() {
      const ds = draftStore.get();
      const rc = revCtl.get();
      const plan = ds.committed;
      const isUpdating = rc.status === 'running';
      const hasDraft = followup.trim().length > 0;
      const showUndo = ds.history.length > 0 && !isUpdating && (${exposeUndoOnDirtyDraft} || !hasDraft);

      const diffBanner = plan.diff
        ? ui.el('div', { id: 'plan-diff', 'data-diff': 'true', style: 'padding:8px 10px;border:1px solid var(--dui-border);border-radius:8px' }, plan.diff)
        : null;

      const spacer = ${detachDiffAboveViewport} && plan.diff
        ? ui.el('div', { style: 'height:760px;flex-shrink:0' }, '超长方案正文把变更摘要顶出 565px 短窗视口')
        : null;

      const answerBox = inlineAnswer
        ? ui.el('p', { id: 'inline-answer', role: 'status' }, inlineAnswer)
        : null;

      const errBox = draftError
        ? ui.el('p', { id: 'draft-error', role: 'alert' }, draftError)
        : stopNotice
          ? ui.el('p', { id: 'stop-notice', role: 'status' }, stopNotice)
          : null;

      const input = ui.el('input', {
        id: 'followup-input',
        'aria-label': '修改或追问当前方案',
        value: followup,
        disabled: isUpdating,
        onInput: (e) => { followup = e.target.value; draftError = ''; render(); },
      });

      const sendBtn = ui.createButton({
        label: '发送补充',
        disabled: isUpdating,
        onClick: async () => {
          const text = followup.trim();
          if (!text) return;
          if (text.endsWith('？') || text.startsWith('请问')) {
            inlineAnswer = '直接回答：共享实例按记账人区分，方案未改动';
            followup = '';
            render();
            return;
          }
          if (text.includes('非法格式')) {
            draftError = '本次补充没有生效，原方案未变，可修改或清空草稿';
            render();
            return;
          }
          if (text.includes('慢速改稿')) {
            const ticket = revCtl.begin();
            stopNotice = '';
            render();
            heldLateResolve = async () => {
              if (${ignoreStopFence}) {
                const leaked = { ver: 99, title: 'v99 · 已停止却迟到覆盖的幽灵方案', diff: '迟到写入' };
                try { await draftStore.commit(leaked); } catch { /* ignore */ }
                render();
              } else {
                const guarded = revCtl.guard(ticket, () => ({ ver: 3, title: 'v3 · 慢速方案', diff: '不应出现' }));
                if (guarded.accepted) {
                  try { await draftStore.commit(guarded.result); } catch { /* ignore */ }
                }
                render();
              }
            };
            return;
          }
          inlineAnswer = '';
          stopNotice = '';
          const nextPlan = { ver: plan.ver + 1, title: 'v2 · 三人离线 CSV 汇总', diff: '方案已更新：由微信多人入口改为离线读取三人 CSV' };
          try {
            await draftStore.commit(nextPlan);
            followup = '';
          } catch {
            draftError = '保存方案失败，原方案未变';
          }
          render();
        },
      });
      sendBtn.id = 'send-followup';

      const stopBtn = isUpdating
        ? ui.createButton({
            label: '停止',
            onClick: () => {
              revCtl.stop();
              stopNotice = '已停止，输入已保留';
              render();
            },
          })
        : null;
      if (stopBtn) stopBtn.id = 'stop-turn';

      const releaseLateBtn = heldLateResolve
        ? ui.createButton({
            label: '触发迟到后台响应',
            variant: 'ghost',
            onClick: async () => {
              const fn = heldLateResolve;
              heldLateResolve = null;
              await fn();
            },
          })
        : null;
      if (releaseLateBtn) releaseLateBtn.id = 'release-late';

      const clearBtn = hasDraft && !isUpdating
        ? ui.createButton({
            label: '清空草稿',
            variant: 'ghost',
            onClick: () => { followup = ''; draftError = ''; draftStore.discardDraft(); render(); },
          })
        : null;
      if (clearBtn) clearBtn.id = 'clear-draft';

      const undoBtn = showUndo
        ? ui.createButton({
            label: '撤回这次修改',
            variant: 'ghost',
            onClick: async () => {
              try { await draftStore.rollbackCommitted(); } catch { /* ignore */ }
              inlineAnswer = '';
              render();
            },
          })
        : null;
      if (undoBtn) undoBtn.id = 'undo-plan';

      const approveBtn = ui.createButton({
        label: ds.approvedRev === ds.rev ? '已确认当前版本' : '确认使用这个方案',
        variant: 'primary',
        disabled: isUpdating || hasDraft || ds.approvedRev === ds.rev,
        onClick: () => { draftStore.approve(ds.rev); render(); },
      });
      approveBtn.id = 'confirm-plan';
      approveBtn.setAttribute('data-commit', 'true');

      const cardEl = ui.el(
        'article',
        {
          id: 'plan-card',
          style: ${detachDiffAboveViewport}
            ? 'padding:12px;display:flex;flex-direction:column;gap:8px;max-height:500px;overflow-y:auto'
            : 'padding:12px;display:grid;gap:8px',
        },
        [
          ui.el('h2', { id: 'plan-title' }, plan.title),
          diffBanner,
          spacer,
          answerBox,
          errBox,
          ui.el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center' }, [
            input,
            sendBtn,
            stopBtn,
            releaseLateBtn,
            clearBtn,
            undoBtn,
          ]),
          ui.el('div', { style: 'display:flex;gap:8px;align-items:center' }, [
            approveBtn,
            ui.el('span', { id: 'consent-state' }, ds.approvedRev === ds.rev ? '许可有效' : '需确认'),
          ]),
        ]
      );

      root.replaceChildren(cardEl);
      if (${detachDiffAboveViewport} && plan.diff) {
        cardEl.scrollTop = cardEl.scrollHeight;
      }
    }
    render();
  `;

  const journey = {
    schema: 'dsh-ui/journey/1',
    slot: 'main',
    commitment: 'staged-config',
    firstOpen: 'real-or-labeled-sample',
    inheritedContext: ['host.theme', 'host.locale', 'workspace.active'],
    inputs: [{ selector: '#followup-input', reason: 'missing-intent' }],
    dialogs: [],
    claims: [{ match: '方案已更新', authority: 'hostStore' }],
  };

  const caseSpec = {
    html: 'index.html',
    journey: 'journey.json',
    widths: [760],
    steps: [
      { action: 'text', selector: '#plan-title', value: 'v1 · 三人各自微信记账' },
      { action: 'fill', selector: '#followup-input', value: '请问家人怎么共用？' },
      { action: 'click', selector: '#send-followup' },
      { action: 'text', selector: '#inline-answer', value: '方案未改动', match: 'contains' },
      { action: 'text', selector: '#plan-title', value: 'v1 · 三人各自微信记账' },
      { action: 'fill', selector: '#followup-input', value: '改为三人离线 CSV 汇总' },
      { action: 'click', selector: '#send-followup' },
      { action: 'text', selector: '#plan-title', value: 'v2 · 三人离线 CSV 汇总' },
      { action: 'click', selector: '#confirm-plan' },
      { action: 'text', selector: '#consent-state', value: '许可有效' },
      { action: 'fill', selector: '#followup-input', value: '非法格式补充' },
      { action: 'click', selector: '#send-followup' },
      { action: 'visible', selector: '#draft-error' },
      { action: 'absent', selector: '#undo-plan' },
      { action: 'click', selector: '#clear-draft' },
      { action: 'visible', selector: '#undo-plan' },
      { action: 'click', selector: '#undo-plan' },
      { action: 'text', selector: '#plan-title', value: 'v1 · 三人各自微信记账' },
      { action: 'text', selector: '#consent-state', value: '需确认' },
      { action: 'fill', selector: '#followup-input', value: '慢速改稿' },
      { action: 'click', selector: '#send-followup' },
      { action: 'click', selector: '#stop-turn' },
      { action: 'text', selector: '#stop-notice', value: '已停止，输入已保留' },
      { action: 'click', selector: '#release-late' },
      { action: 'text', selector: '#plan-title', value: 'v1 · 三人各自微信记账' },
    ],
  };

  // Break 2A (Finder 0.17.4 bug): Undo stays visible on failed draft edit -> MUST FAIL (exit 1)
  const brokenUndoCase = await stageFixture(path.join(tmp, 'broken-undo'), {
    entryCode: makeCardCode({ exposeUndoOnDirtyDraft: true }),
    journey,
    caseSpec,
  });
  assert.equal((await audit(brokenUndoCase, { trust: true })).ok, false);

  // Break 2B (Finder 0.17.6 preflight 50558301704 bug): Stop fails to block late write -> MUST FAIL (exit 1)
  const brokenStopCase = await stageFixture(path.join(tmp, 'broken-stop'), {
    entryCode: makeCardCode({ ignoreStopFence: true }),
    journey,
    caseSpec,
  });
  assert.equal((await audit(brokenStopCase, { trust: true })).ok, false);

  // Break 2C (760x565 short-viewport blind commit): Diff scrolled off viewport while commit button enabled -> MUST FAIL (exit 1)
  const brokenBlindCommitCase = await stageFixture(path.join(tmp, 'broken-blind-commit'), {
    entryCode: makeCardCode({ detachDiffAboveViewport: true }),
    journey,
    caseSpec,
  });
  const blindRes = await audit(brokenBlindCommitCase, { trust: true });
  assert.equal(blindRes.ok, false, 'Blind commit with diff scrolled off 760x565 viewport must fail P5');
  assert.match(JSON.stringify(blindRes), /blind-commit-off-viewport/);

  // Restore 2.7 clean implementation -> MUST PASS (exit 0)
  const goodCase = await stageFixture(path.join(tmp, 'good'), {
    entryCode: makeCardCode(),
    journey,
    caseSpec,
  });
  const goodRes = await audit(goodCase, { trust: true });
  assert.equal(goodRes.ok, true, JSON.stringify(goodRes.rows, null, 2));
});

test('Litmus ③ (Finder 0.16.1 F06 Updater + Reel/Elder Session Handoff & Poll Error Isolation): honest double-fault recovery + existing draft protection + poll isolation (break -> exit 1, restore -> exit 0)', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-litmus-3-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const makeUpdaterHandoffCode = ({
    lieRolledBackOnDoubleFail = false,
    clobberExistingSessionDraft = false,
    wipeErrorOnPoll = false,
  } = {}) => `
    import * as ui from './registry/dom/index.js';
    const root = document.getElementById('app');
    let nativeChatDraft = '用户正在输入框写了一半的话';
    let updateState = 'idle';

    const handoff = ui.createSessionHandoff({
      readSessionDraft: async () => (${clobberExistingSessionDraft} ? '' : nativeChatDraft),
      prefillSession: async ({ text }) => { nativeChatDraft = text; },
    });

    function render() {
      const hs = handoff.get();
      const batchNpmBtn = ui.createButton({
        label: '一键更新常规 npm 插件',
        onClick: () => { updateState = 'npm-updated'; render(); },
      });
      batchNpmBtn.id = 'batch-npm';

      const tgzFailBtn = ui.createButton({
        label: '模拟本地 .tgz 切源与回滚双双失败',
        onClick: () => {
          updateState = ${lieRolledBackOnDoubleFail} ? 'lied-rolled-back' : 'recovery-pending';
          handoff.setMutationError('切源与自动恢复均失败，待手动核对原安装包');
          render();
        },
      });
      tgzFailBtn.id = 'tgz-double-fail';

      const pollBtn = ui.createButton({
        label: '触发 2.5s 状态轮询',
        variant: 'ghost',
        onClick: () => {
          handoff.recordPoll({ ok: true });
          if (${wipeErrorOnPoll}) handoff.clearMutationError();
          render();
        },
      });
      pollBtn.id = 'poll-tick';

      const handoffBtn = ui.createButton({
        label: '将排障说明填入会话草稿',
        onClick: async () => {
          await handoff.handoff({ sessionId: 'main', text: '请帮我核对插件恢复状态', policy: 'protect' });
          render();
        },
      });
      handoffBtn.id = 'prefill-chat';

      root.replaceChildren(
        ui.el('section', { style: 'padding:12px;display:grid;gap:8px' }, [
          ui.el('h2', {}, '我的插件与交接'),
          ui.el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, [batchNpmBtn, tgzFailBtn, pollBtn, handoffBtn]),
          ui.el('p', { id: 'upd-status', role: 'status' },
            updateState === 'npm-updated' ? '常规插件已直接更新（零多余确认框）' :
            updateState === 'lied-rolled-back' ? '已回滚并恢复原版' :
            updateState === 'recovery-pending' ? '待恢复：原本地包尚未恢复' : '待检查'),
          hs.mutationError ? ui.el('p', { id: 'mut-error', role: 'alert' }, hs.mutationError) : null,
          ui.el('p', { id: 'handoff-phase', role: 'status' },
            hs.phase === 'blocked-existing-draft' ? '输入框已有草稿，未覆盖' :
            hs.phase === 'prefilled-awaiting-send' ? '草稿已填好，去发送' : '未交接'),
          ui.el('p', { id: 'native-draft' }, nativeChatDraft),
        ])
      );
    }
    render();
  `;

  const journey = {
    schema: 'dsh-ui/journey/1',
    slot: 'main',
    commitment: 'session-handoff',
    firstOpen: 'real-or-labeled-sample',
    inheritedContext: ['host.theme', 'host.locale'],
    inputs: [],
    dialogs: [],
    claims: [{ match: '草稿已填好', authority: 'sessionDraft' }],
  };

  const caseSpec = {
    html: 'index.html',
    journey: 'journey.json',
    widths: [760],
    steps: [
      { action: 'click', selector: '#batch-npm' },
      { action: 'absent', selector: 'dialog[open]' },
      { action: 'text', selector: '#upd-status', value: '常规插件已直接更新（零多余确认框）' },
      { action: 'click', selector: '#tgz-double-fail' },
      { action: 'text', selector: '#upd-status', value: '待恢复：原本地包尚未恢复' },
      { action: 'visible', selector: '#mut-error' },
      { action: 'click', selector: '#poll-tick' },
      { action: 'visible', selector: '#mut-error' },
      { action: 'click', selector: '#prefill-chat' },
      { action: 'text', selector: '#handoff-phase', value: '输入框已有草稿，未覆盖' },
      { action: 'text', selector: '#native-draft', value: '用户正在输入框写了一半的话' },
    ],
  };

  // Break 3A (Finder 0.16.1 F06): Lying "已回滚" on double failure -> MUST FAIL (exit 1)
  assert.equal(
    (
      await audit(
        await stageFixture(path.join(tmp, 'lie-rollback'), {
          entryCode: makeUpdaterHandoffCode({ lieRolledBackOnDoubleFail: true }),
          journey,
          caseSpec,
        }),
        { trust: true },
      )
    ).ok,
    false,
  );

  // Break 3B (Elder Steward 0.1.1 bug): 2.5s poll wipes mutation error -> MUST FAIL (exit 1)
  assert.equal(
    (
      await audit(
        await stageFixture(path.join(tmp, 'wipe-poll'), {
          entryCode: makeUpdaterHandoffCode({ wipeErrorOnPoll: true }),
          journey,
          caseSpec,
        }),
        { trust: true },
      )
    ).ok,
    false,
  );

  // Break 3C (Family Assistant <0.2.15 bug): Prefill overwrites unsent chat draft -> MUST FAIL (exit 1)
  assert.equal(
    (
      await audit(
        await stageFixture(path.join(tmp, 'clobber-draft'), {
          entryCode: makeUpdaterHandoffCode({ clobberExistingSessionDraft: true }),
          journey,
          caseSpec,
        }),
        { trust: true },
      )
    ).ok,
    false,
  );

  // Restore 2.7 clean implementation -> MUST PASS (exit 0)
  const goodRes = await audit(
    await stageFixture(path.join(tmp, 'good'), {
      entryCode: makeUpdaterHandoffCode(),
      journey,
      caseSpec,
    }),
    { trust: true },
  );
  assert.equal(goodRes.ok, true, JSON.stringify(goodRes.rows, null, 2));
});

test('Litmus ④ (Finder 0.17.0 12-Line Rightbar Reader Bug vs 2.7 tasks/reading-triage): focus-drop & reload amnesia fail (exit 1), 2.7 reading-triage passes (exit 0)', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-litmus-4-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  // 1. Reproduce the exact 12-line Finder 0.17.0 rightbar reader sample (useState-only + unmounted row button)
  const legacyReaderDir = path.join(tmp, 'legacy-0170-reader');
  const legacyCase = await stageFixture(legacyReaderDir, {
    entryCode: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import { createButton } from './registry/react/button.js';
      import { createListRow } from './registry/react/list-row.js';
      import { createStatusIndicator } from './registry/react/status-indicator.js';
      const h = React.createElement;
      const Button = createButton(React);
      const { List, ListRow } = createListRow(React);
      const Status = createStatusIndicator(React);
      function LegacyReader() {
        const [filter, setFilter] = React.useState(true);
        const [read, setRead] = React.useState(false);
        const all = [{ id: 'a1', title: '设计笔记', read }, { id: 'a2', title: '颜色与布局', read: true }];
        const rows = all.filter((x) => !filter || !x.read);
        return h('section', { style: { padding: '12px' } },
          h('h2', null, '阅读清单'),
          h('button', { id: 'toggle-filter', type: 'button', onClick: () => setFilter(!filter) }, filter ? '查看全部' : '只看未读'),
          h(List, null, ...rows.map((row) =>
            h('div', { key: row.id, 'data-legacy-row': row.id },
              h(ListRow, {
                title: row.title,
                action: row.read
                  ? h(Status, { state: 'done', label: '已读' })
                  : h('button', { id: 'mark-' + row.id, type: 'button', onClick: () => setRead(true) }, '标为已读'),
              })))),
          h('p', { id: 'legacy-status', role: 'status' }, rows.length ? '待读 ' + rows.length : '已读 2 篇')
        );
      }
      createRoot(document.getElementById('app')).render(h(LegacyReader));
    `,
    journey: {
      schema: 'dsh-ui/journey/1',
      slot: 'sidebar.right.pane.tab',
      commitment: 'local-reversible',
      firstOpen: 'real-or-labeled-sample',
      inheritedContext: ['host.theme', 'host.locale'],
      inputs: [],
      dialogs: [],
      claims: [{ match: '已读', authority: 'hostStore' }],
    },
    caseSpec: {
      html: 'index.html',
      journey: 'journey.json',
      widths: [320],
      steps: [
        { action: 'press', selector: '#mark-a1', value: 'Enter' },
        { action: 'focus', selector: '#toggle-filter' },
      ],
    },
  });

  const legacyAudit = await audit(legacyCase, { trust: true });
  assert.equal(legacyAudit.ok, false, '12-line legacy reader dropping focus to document.body must fail audit');
  assert.match(JSON.stringify(legacyAudit), /focus-drop-to-body/);

  // 2. Build & verify 2.7 tasks/reading-triage across 300/320/400px Light & Dark
  const triageDir = path.join(tmp, 'reading-triage-preview');
  await buildReadingTriagePreview(triageDir);

  const scanReport = await scan(path.join(triageDir, 'preview.html'), {
    trust: true,
    widths: '300,320,400',
    themes: 'light,dark',
  });
  assert.equal(scanReport.ok, true, JSON.stringify(scanReport.rows, null, 2));

  const triageAudit = await audit(path.join(triageDir, 'case.json'), { trust: true });
  assert.equal(triageAudit.ok, true, JSON.stringify(triageAudit.rows, null, 2));

  // 3. Break 4B: Strip hostStore bridge from reading-triage so state lives only in memory -> cold reload P2 MUST FAIL
  const brokenTriageDir = path.join(tmp, 'reading-triage-amnesia');
  const amnesiaCase = await stageFixture(brokenTriageDir, {
    entryCode: `
      import { createReadingTriage, sampleItems } from './tasks/reading-triage/model.js';
      import { mountReadingTriage } from './tasks/reading-triage/view.js';
      let memIds = ['item-3'];
      let memFilter = 'unread';
      const volatileStore = createReadingTriage({
        items: () => sampleItems,
        readIds: () => memIds,
        saveReadIds: (ids) => { memIds = [...ids]; return memIds; },
        readFilter: () => memFilter,
        saveFilter: (f) => { memFilter = f; return f; },
      });
      mountReadingTriage(document.getElementById('app'), volatileStore);
    `,
    extraCss: fs.readFileSync(path.join(ROOT, 'tasks/reading-triage/style.css'), 'utf8'),
    journey: JSON.parse(fs.readFileSync(path.join(ROOT, 'tasks/reading-triage/journey.json'), 'utf8')),
    caseSpec: {
      ...JSON.parse(fs.readFileSync(path.join(ROOT, 'tasks/reading-triage/case.json'), 'utf8')),
      html: 'index.html',
      widths: [320],
    },
  });
  const amnesiaAudit = await audit(amnesiaCase, { trust: true });
  assert.equal(amnesiaAudit.ok, false, 'In-memory-only reading triage losing read state on cold reload must fail P2');
  assert.match(JSON.stringify(amnesiaAudit), /P2\.no-phantom-completion/);
});
