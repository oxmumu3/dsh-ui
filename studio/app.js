import * as ui from '../registry/dom/index.js';
import { createInspector, demoAdapter } from '../tasks/inspector/model.js';
import { mountInspector } from '../tasks/inspector/view.js';
import { createReadingTriage, readingAdapter } from '../tasks/reading-triage/model.js';
import { mountReadingTriage } from '../tasks/reading-triage/view.js';
import registry from '../registry.json';
import source from '../tasks/inspector/view.js?raw';

const $ = (selector) => document.querySelector(selector);
const { el } = ui;
const cfg = registry.tasks[0];
const isFixture = new URLSearchParams(location.search).has('fixture');

const CREATOR_PROMPT =
  '写这个插件界面时，请直接用 npm 官方源的 @oxmumu3/dsh-ui@latest：先按我的需求做写前减法，取用里面的官方同款零件和流程原语，写完跑通 dsh-ui 自动体检和全流程验收再交给我。';

const LAYER_META = {
  all: { label: '全部' },
  shell: { label: '布局壳层' },
  controls: { label: '交互控件' },
  surfaces: { label: '信息表面' },
  'ai-workbench': { label: 'AI 工作台' },
  journey: { label: '2.7 流程原语' },
};

const PRIMITIVE_DESC = {
  'panel-shell': '根弹性容器、独立滚动口与容器查询宿主（支持分屏与窄栏）。',
  topbar: '单行顶部栏，自动预留宿主折叠侧栏窗口按钮避让净空。',
  section: '直接语义 H2 标题区块与细线分隔符（无多余眉标）。',
  colophon: '克制的插件版本号与开源仓库页脚说明。',
  button: '两级主次按钮、图标圆钮与禁用/加载锁定态。',
  'segmented-control': '互斥分段筛选器，支持方向键移动与焦点同步。',
  tabs: 'ARIA 标签页，支持 Left/Right/Home/End 键盘切换。',
  switch: '标准开关（role="switch"），支持失败回滚 setChecked。',
  input: '带标签输入框、多行文本框与可清空搜索框（清空后焦点回归）。',
  'settings-row': '设置行控件，<420px 窄栏自动纵向堆叠。',
  card: '纯平单层卡片表面，避免多层边框套娃。',
  'list-row': '可扫描列表行，行点击与行尾动作独立隔离不误触。',
  'status-indicator': '5 态圆点与强制文字标签（仅 running 允许脉动）。',
  dialog: '原生顶层 <dialog>，支持 Esc、背景点击守卫与焦点恢复。',
  feedback: '空状态、轻提示 Toast 与骨架屏反馈原语。',
  'action-card': '对话尾端决策卡，展示真实范围并在决策后收起按钮。',
  'execution-trace': '可折叠的 Agent 与工具调用执行轨迹链。',
  'approval-banner': '显式范围与可逆性确认横幅，防止无边界误操作。',
  'code-snippet': '等宽代码块、一键复制（含拒绝兜底）与键值掩码展示。',
  tooltip: '语义配色悬停/聚焦提示与快捷键键帽 Kbd。',
  'revision-controller': '单对象递增版本与取消围栏：原地改稿后丢弃迟到的旧版本回执。',
  'transaction-gate': '五态事务与失联核对门禁：丢回执时锁定写入，只允许只读核对。',
  'collection-focus': '列表项移除前捕获索引：标为已读后焦点自动顺移到下一项或空态按钮。',
  'draft-store': '已提交版与草稿隔离：清空失败草稿不误撤上一版，回退自动清除旧授权。',
  'session-handoff': '宿主会话草稿交接与双通道错误隔离：保护既有草稿，轮询不擦除写报错。',
};

const SLOT_LABELS = ['主面板', '右侧栏', '行动卡', '设置'];

let activePanel = 'gallery';
let activeLayer = 'all';
let activeTask = 'inspector';
let slot = 'main';
let store;
let cleanup;
let unsubscribe;
let triageCleanup;

$('#version').textContent = 'v' + registry.version;
$('#hero-prompt-text').textContent = CREATOR_PROMPT;

function setFontSize(px) {
  const val = String(px || 14);
  if ($('#font').value !== val) $('#font').value = val;
  if ($('#lab-font').value !== val) $('#lab-font').value = val;
  document.documentElement.style.setProperty('--dsh-content-font-size', val + 'px');
  $('#sample').style.setProperty('--dsh-content-font-size', val + 'px');
  $('#triage-stage').style.setProperty('--dsh-content-font-size', val + 'px');
}
$('#font').onchange = () => setFontSize($('#font').value);
$('#lab-font').onchange = () => setFontSize($('#lab-font').value);

function applyTheme() {
  const name = $('#theme').value;
  const isDark = /dark/i.test(name);
  document.body.dataset.theme = isDark ? 'dark' : 'light';
  document.body.toggleAttribute('data-ds-dark-theme', isDark);
  const skin = name.startsWith('paper') ? 'paper' : 'native';
  document.querySelectorAll('.dui-root').forEach((node) => {
    node.setAttribute('data-dui-skin', skin);
  });
}
$('#theme').onchange = applyTheme;

async function copyPrompt(btn, statusNode) {
  const orig = btn.textContent;
  try {
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      throw new Error('unavailable');
    }
    await navigator.clipboard.writeText(CREATOR_PROMPT);
    btn.textContent = '已复制口令';
    if (statusNode) statusNode.textContent = '已复制，直接贴到 DeepSeek Harness 创造模式即可。';
    setTimeout(() => {
      btn.textContent = orig;
    }, 1800);
  } catch {
    btn.textContent = '请手动复制';
    if (statusNode) statusNode.textContent = '当前环境未授予剪贴板权限，请选中上方口令手动复制。';
    const range = document.createRange();
    const target = $('#hero-prompt-text');
    if (target) {
      range.selectNodeContents(target);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }
}

$('#copy-prompt').onclick = () => copyPrompt($('#copy-prompt'), $('#hero-copy-status'));
$('#hero-copy-btn').onclick = () => copyPrompt($('#hero-copy-btn'), $('#hero-copy-status'));

const snippet = (code, language = 'Shell') => ui.createCodeSnippet({ code, language });

/* ============================================================
 * Gallery: 25 live interactive cards (20 UI + 5 real 2.7 state machines)
 * ============================================================ */
function createLiveDemo(spec) {
  const wrap = el('div', { className: 'comp-stage-inner' });
  const msg = el('p', { className: 'demo-status', role: 'status' });
  const say = (text, tone = '') => () => {
    msg.textContent = text;
    msg.className = 'demo-status' + (tone ? ' demo-status--' + tone : '');
  };
  const btn = (label, fn, opts = {}) => ui.createButton({ label, size: 'sm', onClick: fn, ...opts });

  const renderCardNodes = (nodes) => {
    wrap.replaceChildren(...[nodes].flat().filter(Boolean), msg);
    applyTheme();
  };

  if (spec.id === 'action-card') {
    const reset = () => {
      msg.textContent = '';
      renderCardNodes(
        ui.createActionCard({
          title: '检查保存目录',
          scope: '只读检查示例工作区，不写入文件。',
          confirmLabel: '开始',
          onConfirm: () => {
            renderCardNodes([
              ui.createActionCard({ title: '检查保存目录', decision: '示例检查完成' }),
              btn('重置示例', reset),
            ]);
            say('决策后已收起确认按钮，避免重复执行。', 'ok')();
            wrap.querySelector('button')?.focus();
          },
          onDismiss: () => {
            renderCardNodes([
              ui.createActionCard({ title: '检查保存目录', decision: '已跳过' }),
              btn('重置示例', reset),
            ]);
            say('已跳过本次操作。')();
            wrap.querySelector('button')?.focus();
          },
        }),
      );
    };
    reset();
    return wrap;
  }

  if (spec.id === 'approval-banner') {
    const reset = () => {
      msg.textContent = '';
      renderCardNodes(
        ui.createApprovalBanner({
          scope: 'workspace.rules.json',
          onApprove: () => {
            renderCardNodes([
              ui.createCard({
                title: 'workspace.rules.json',
                body: el('div', {}, [ui.createStatusIndicator({ state: 'done', label: '已确认示例授权' })]),
              }),
              btn('重置示例', reset),
            ]);
            say('已确认示例授权 · 可重置再次体验。', 'ok')();
            wrap.querySelector('button')?.focus();
          },
          onDeny: () => {
            renderCardNodes([
              ui.createCard({
                title: 'workspace.rules.json',
                body: el('div', {}, [ui.createStatusIndicator({ state: 'wait', label: '已拒绝示例授权' })]),
              }),
              btn('重置示例', reset),
            ]);
            say('已拒绝示例授权 · 可重置再次体验。', 'warn')();
            wrap.querySelector('button')?.focus();
          },
        }),
      );
    };
    reset();
    return wrap;
  }

  if (spec.id === 'dialog') {
    const dlg = ui.createDialog({
      title: '检查详情',
      body: '快照保存目录存在规则冲突。按 Escape 或点遮罩关闭后，焦点会回到触发按钮。',
    });
    renderCardNodes([btn('查看详情', (e) => dlg.openModal(e.currentTarget)), dlg]);
    return wrap;
  }

  if (spec.id === 'code-snippet') {
    renderCardNodes(snippet('npx --no-install dsh-ui list'));
    return wrap;
  }

  if (spec.id === 'revision-controller') {
    const ctrl = ui.createRevisionController({
      objectId: 'plan-draft',
      initial: '导出格式：Markdown（v1）',
    });
    let heldTicket = null;
    let lastEvent = '先点「发出 v1 请求」模拟慢网络请求在途。';
    let lastTone = '';

    const draw = () => {
      const s = ctrl.get();
      const statusBadge = ui.createStatusIndicator({
        state: s.status === 'running' ? 'running' : s.status === 'stopped' ? 'wait' : 'idle',
        label: s.status === 'running' ? '请求在途' : s.status === 'stopped' ? '已停止' : '空闲',
      });
      const box = el('div', { className: 'journey-box' }, [
        el('div', { className: 'journey-meta' }, [
          el('span', {}, ['当前版本：', el('strong', {}, 'v' + s.rev), ' · epoch ', el('strong', {}, String(s.epoch))]),
          statusBadge,
        ]),
        el('div', { className: 'journey-kv' }, [
          el('span', {}, s.value),
        ]),
        el('div', { className: 'demo-inline-row' }, [
          btn('发出 v1 请求', () => {
            heldTicket = ctrl.begin();
            lastEvent = '已发出 v' + heldTicket.rev + ' 请求（挂起未返回）。现在可点击「原地改到 v2」或「停止」。';
            lastTone = '';
            draw();
          }, { disabled: Boolean(heldTicket && ctrl.isCurrent(heldTicket)) }),
          btn('原地改到 v2', () => {
            ctrl.amend((prev) => (prev.includes('v1') ? '导出格式：JSON（已改稿）' : '导出格式：CSV（已继续改稿）'));
            lastEvent = '已升至 v' + ctrl.get().rev + ' 并取消在途旧请求。点「放行迟到 v1 回执」验证拦截。';
            lastTone = 'ok';
            draw();
          }),
          btn('放行迟到回执', () => {
            if (!heldTicket) {
              lastEvent = '当前没有挂起的旧请求，请先点「发出 v1 请求」。';
              lastTone = 'warn';
              draw();
              return;
            }
            const ticket = heldTicket;
            heldTicket = null;
            const res = ctrl.guard(ticket, () => '旧请求尝试覆盖为：过期结果');
            lastEvent = res.stale
              ? '已拦截并丢弃迟到的 v' + ticket.rev + ' 回执（accepted: false, stale: true），当前新版本未受影响。'
              : '当前版本匹配，回执已采纳（accepted: true）。';
            lastTone = res.stale ? 'ok' : '';
            draw();
          }, { disabled: !heldTicket }),
          btn('停止', () => {
            ctrl.stop();
            lastEvent = '已发送停止信号并递增围栏 epoch，晚到响应无法改写状态。';
            lastTone = 'warn';
            draw();
          }),
        ]),
        el('div', { className: 'journey-note' + (lastTone ? ' journey-note--' + lastTone : '') }, lastEvent),
      ]);
      wrap.replaceChildren(box, msg);
      applyTheme();
    };
    draw();
    return wrap;
  }

  if (spec.id === 'transaction-gate') {
    let writes = 0;
    let lookups = 0;
    let receiptBook = new Map();
    const gate = ui.createTransactionGate({
      uid: () => 'op-' + String(writes + 1).padStart(2, '0'),
      execute: async (opId) => {
        writes += 1;
        receiptBook.set(opId, { ok: true, opId, rev: 1 });
        const err = new Error('网络中断，未收到回执');
        err.effect = 'unknown';
        throw err;
      },
      lookup: async (opId) => {
        lookups += 1;
        const found = receiptBook.get(opId);
        return found || { status: 'not_found', effect: 'none' };
      },
      verifyReceipt: (res, ctx) => Boolean(res && res.ok === true && res.opId === ctx.opId && res.rev === ctx.rev),
    });
    let note = '点击提交模拟「写入已到达后端，但回执丢失」，观察防重锁。';
    let noteTone = '';

    const draw = () => {
      const s = gate.get();
      const mapState = {
        idle: { st: 'idle', label: '空闲' },
        running: { st: 'running', label: '提交中' },
        unknown: { st: 'wait', label: '待核对（写入已锁定）' },
        confirmed: { st: 'done', label: '已核对生效' },
        failed: { st: 'error', label: '未生效' },
      }[s.phase] || { st: 'idle', label: s.phase };

      const box = el('div', { className: 'journey-box' }, [
        el('div', { className: 'journey-meta' }, [
          ui.createStatusIndicator({ state: mapState.st, label: mapState.label }),
          el('span', {}, ['写入 ', el('strong', {}, String(writes)), ' 次 · 只读核对 ', el('strong', {}, String(lookups)), ' 次']),
        ]),
        el('div', { className: 'demo-inline-row' }, [
          btn(s.phase === 'unknown' ? '尝试重复提交（已锁）' : '提交（模拟丢回执）', async () => {
            const res = await gate.submit({ action: 'sync' }, { rev: 1 });
            if (res.skipped) {
              note = '被单飞门禁拦截（skipped: true, reason: "' + res.reason + '"），写入次数仍为 ' + writes + ' 次。';
              noteTone = 'ok';
            } else if (res.state.phase === 'unknown') {
              note = '回执丢失（' + res.state.opId + '），进入 unknown 冻结态。请先点「只读核对结果」。';
              noteTone = 'warn';
            }
            draw();
          }, { variant: s.phase === 'confirmed' ? 'ghost' : 'primary', disabled: s.phase === 'confirmed' }),
          btn('只读核对结果', async () => {
            await gate.reconcile();
            note = '已通过 lookup(' + (s.opId || '-') + ') 确认生效，总写入严格为 ' + writes + ' 次。';
            noteTone = 'ok';
            draw();
          }, { disabled: s.phase !== 'unknown' }),
          btn('重置', () => {
            writes = 0;
            lookups = 0;
            receiptBook = new Map();
            gate.reset({ force: true });
            note = '已重置，可再次测试丢回执与防重发。';
            noteTone = '';
            draw();
          }),
        ]),
        el('div', { className: 'journey-note' + (noteTone ? ' journey-note--' + noteTone : '') }, note),
      ]);
      wrap.replaceChildren(box, msg);
      applyTheme();
    };
    draw();
    return wrap;
  }

  if (spec.id === 'collection-focus') {
    const allItems = [
      { id: 'c1', label: '01 · 窄栏滚动边界核对' },
      { id: 'c2', label: '02 · 丢失回执只读恢复' },
      { id: 'c3', label: '03 · 暗色对比度基线' },
    ];
    let unread = allItems.map((x) => x.id);
    let lastFocusLabel = '尚未操作';
    const focusCtl = ui.createCollectionFocus({
      getVisibleIds: () => unread,
      itemSelector: (id) => `[data-demo-read="${id}"]`,
      emptyFallbackSelector: '[data-demo-empty-reset]',
    });

    const box = el('div', { className: 'journey-box' });
    const draw = () => {
      const visible = allItems.filter((x) => unread.includes(x.id));
      const rows = visible.length
        ? ui.createList({
            children: visible.map((item) => {
              const markBtn = btn('标为已读', () => {
                focusCtl.actAndAdvance(
                  item.id,
                  () => {
                    unread = unread.filter((id) => id !== item.id);
                    draw();
                  },
                  box,
                ).then(({ focused }) => {
                  lastFocusLabel = focused
                    ? focused.getAttribute('aria-label') || focused.textContent || focused.tagName
                    : 'none';
                  const readout = box.querySelector('[data-focus-readout]');
                  if (readout) readout.textContent = '当前真实焦点：' + lastFocusLabel;
                });
              });
              markBtn.setAttribute('data-demo-read', item.id);
              markBtn.setAttribute('aria-label', '标为已读：' + item.label);
              return ui.createListRow({ title: item.label, action: markBtn });
            }),
          })
        : el('div', { className: 'journey-note journey-note--ok' }, [
            '待读已清空。',
            (() => {
              const resetBtn = btn('恢复列表', () => {
                unread = allItems.map((x) => x.id);
                lastFocusLabel = '01 · 窄栏滚动边界核对';
                draw();
                box.querySelector('[data-demo-read="c1"]')?.focus({ preventScroll: true });
              });
              resetBtn.setAttribute('data-demo-empty-reset', 'true');
              resetBtn.style.marginInlineStart = '8px';
              return resetBtn;
            })(),
          ]);

      box.replaceChildren(
        el('div', { className: 'journey-meta' }, [
          el('span', {}, ['剩余未读：', el('strong', {}, String(visible.length))]),
          el('span', { 'data-focus-readout': 'true' }, '当前真实焦点：' + lastFocusLabel),
        ]),
        rows,
      );
      applyTheme();
    };
    draw();
    wrap.replaceChildren(box, msg);
    return wrap;
  }

  if (spec.id === 'draft-store') {
    let persisted = '默认方案（v1）';
    const dStore = ui.createDraftStore({
      initial: persisted,
      mode: 'staged',
      read: async () => persisted,
      write: async (val) => {
        persisted = val;
      },
    });
    let note = '可先「提交 v2」，再点「批准当前版」，体会清空草稿与回退已提交版的边界。';
    let noteTone = '';

    const draw = () => {
      const s = dStore.get();
      const input = ui.createInput({
        id: 'gallery-draft-input',
        ariaLabel: '草稿内容',
        value: s.draft || '',
        onChange: (val) => {
          dStore.edit(val);
          const dirtyTag = wrap.querySelector('[data-draft-dirty]');
          if (dirtyTag) dirtyTag.textContent = dStore.get().isDirty ? '有未提交草稿' : '与已提交一致';
        },
      });
      const box = el('div', { className: 'journey-box' }, [
        el('div', { className: 'journey-meta' }, [
          el('span', {}, ['已提交 v', el('strong', {}, String(s.rev)), ' · 授权版：', el('strong', {}, s.approvedRev ? 'v' + s.approvedRev : '未授权')]),
          el('span', { 'data-draft-dirty': 'true' }, s.isDirty ? '有未提交草稿' : '与已提交一致'),
        ]),
        el('div', { className: 'journey-kv' }, [
          el('span', {}, ['已生效内容：', el('code', {}, String(s.committed))]),
        ]),
        el('div', { className: 'journey-input-row' }, [
          el('label', { for: 'gallery-draft-input' }, '编辑新草稿'),
          input,
        ]),
        el('div', { className: 'demo-inline-row' }, [
          btn('提交草稿', async () => {
            const res = await dStore.commit();
            note = res.ok
              ? '已保存并读回核实（v' + dStore.get().rev + '），旧执行授权已自动清空。'
              : '保存失败：' + res.error;
            noteTone = res.ok ? 'ok' : 'danger';
            draw();
          }, { variant: 'primary' }),
          btn('批准当前版', () => {
            dStore.approve();
            note = dStore.get().approvedRev
              ? '已批准 v' + dStore.get().approvedRev + ' 执行许可。'
              : '存在未提交草稿时拒绝批准，请先提交或清空草稿。';
            noteTone = dStore.get().approvedRev ? 'ok' : 'warn';
            draw();
          }),
          btn('清空草稿', () => {
            dStore.discardDraft();
            note = '仅清空未提交草稿，已生效 v' + dStore.get().rev + ' 未被撤回。';
            noteTone = 'ok';
            draw();
          }),
          btn('回退已提交版', async () => {
            const res = await dStore.rollbackCommitted();
            note = res.ok
              ? '已回退至历史内容，且旧执行授权已清零（approvedRev: null）。'
              : '尚无历史版本可回退，请先修改并提交一次。';
            noteTone = res.ok ? 'warn' : '';
            draw();
          }, { disabled: s.history.length === 0 }),
        ]),
        el('div', { className: 'journey-note' + (noteTone ? ' journey-note--' + noteTone : '') }, note),
      ]);
      wrap.replaceChildren(box, msg);
      applyTheme();
    };
    draw();
    return wrap;
  }

  if (spec.id === 'session-handoff') {
    let hostDraft = '我刚写到一半的提问……';
    const handoff = ui.createSessionHandoff({
      readSessionDraft: async () => hostDraft,
      prefillSession: async ({ text }) => {
        hostDraft = text;
      },
    });
    let note = '模拟宿主输入框已有未发文本；预填不会覆盖对方输入，且后台轮询不会擦除写报错。';
    let noteTone = '';

    const draw = () => {
      const s = handoff.get();
      const box = el('div', { className: 'journey-box' }, [
        el('div', { className: 'journey-kv' }, [
          el('span', {}, ['宿主现有草稿：', el('code', {}, hostDraft || '（空）')]),
          el('span', {}, [
            '交接状态：',
            el('code', {}, s.phase),
            ' · 后台轮询：',
            el('code', {}, s.readStatus + (s.lastSyncedAt ? ' @ ' + new Date(s.lastSyncedAt).toLocaleTimeString('zh-CN', { hour12: false }) : '')),
          ]),
        ]),
        s.mutationError
          ? el('div', { className: 'journey-note journey-note--danger', role: 'alert' }, '写通道报错（独立保留）：' + s.mutationError)
          : null,
        el('div', { className: 'demo-inline-row' }, [
          btn('预填草稿（保护已有输入）', async () => {
            const res = await handoff.handoff({ sessionId: 'main-1', text: '来自插件的摘要草稿', policy: 'protect' });
            if (res.blocked) {
              note = '检测到宿主已有草稿，已拦下覆盖（blocked-existing-draft）。';
              noteTone = 'warn';
            } else if (res.ok) {
              note = '已填入待发送（submitted: false），绝不谎报「已执行」。';
              noteTone = 'ok';
            }
            draw();
          }, { variant: 'primary' }),
          btn('模拟写失败', () => {
            handoff.setMutationError('上次发送失败：通道暂不可达');
            note = '现在点「触发后台轮询」，观察上面的红色报错不会被轮询成功抹掉。';
            noteTone = '';
            draw();
          }),
          btn('触发后台轮询', () => {
            handoff.recordPoll({ ok: true });
            note = s.mutationError
              ? '轮询成功已更新时间，但写通道报错依然独立保留！'
              : '后台轮询正常更新读状态。';
            noteTone = 'ok';
            draw();
          }),
          btn('清空宿主草稿', () => {
            hostDraft = '';
            handoff.clearMutationError();
            note = '已清空宿主草稿，现在再点预填可进入 prefilled-awaiting-send。';
            noteTone = '';
            draw();
          }),
        ]),
        el('div', { className: 'journey-note' + (noteTone ? ' journey-note--' + noteTone : '') }, note),
      ]);
      wrap.replaceChildren(box, msg);
      applyTheme();
    };
    draw();
    return wrap;
  }

  const staticDemos = {
    'panel-shell': () =>
      ui.createPanelShell({
        children: el('p', { style: 'margin:0;padding:8px 0;font-size:13px;color:var(--dui-ink-2)' }, '主内容独立滚动区域，自带 @container 断点。'),
        topbar: ui.createTopbar({ brand: '检查记录', draggable: false }),
      }),
    topbar: () =>
      ui.createTopbar({
        brand: '本地快照',
        draggable: false,
        right: btn('检查', say('已触发检查', 'ok')),
      }),
    section: () =>
      ui.createSection({
        title: '通知',
        description: '仅在发现冲突时提示。',
        children: ui.createSwitch({ ariaLabel: '冲突通知', onChange: (v) => say(v ? '已开启冲突通知' : '已关闭冲突通知')() }),
      }),
    colophon: () =>
      el('div', { className: 'demo-inline-row', style: 'flex-direction:column;align-items:stretch;gap:8px' }, [
        el('p', { className: 'demo-status', style: 'padding:0 2px' }, '插件主面板底部信息区：'),
        ui.createColophon({ name: 'dsh-ui', version: registry.version }),
      ]),
    button: () =>
      el('div', { className: 'demo-inline-row' }, [
        btn('主要动作', say('点击了主要按钮', 'ok'), { variant: 'primary' }),
        btn('次要动作', say('点击了次要按钮')),
        btn('轻量按钮', say('点击了轻量按钮'), { variant: 'ghost' }),
        btn('已锁定', () => {}, { disabled: true }),
      ]),
    'segmented-control': () =>
      ui.createSegmentedControl({
        options: ['全部', '异常', '已完成'].map((value) => ({ value, label: value })),
        value: '全部',
        ariaLabel: '示例筛选分段',
        onChange: (v) => say('当前筛选：' + v)(),
      }),
    tabs: () =>
      ui.createTabs({
        items: ['概览', '记录', '权限'].map((id) => ({ id, label: id })),
        activeId: '概览',
        ariaLabel: '示例标签页',
        onChange: (id) => say('切换到标签：' + id)(),
      }),
    switch: () =>
      el('div', { className: 'demo-inline-row' }, [
        ui.createSwitch({ ariaLabel: '自动检查开关', onChange: (v) => say(v ? '自动检查：已开启' : '自动检查：已关闭')() }),
        el('span', { className: 'demo-status' }, '点击或按空格切换'),
      ]),
    input: () =>
      ui.createSearchField({
        label: '搜索规则',
        id: 'gallery-search-field',
        placeholder: '输入关键字…',
        onChange: (q) => say(q ? '正在筛选：' + q : '显示全部规则')(),
      }),
    'settings-row': () =>
      ui.createSettingsRow({
        title: '仅显示异常',
        description: '窄于 420px 自动改为上下堆叠。',
        control: ui.createSwitch({ ariaLabel: '示例仅显示异常', onChange: (v) => say(v ? '已设为仅显示异常' : '已恢复显示全部')() }),
      }),
    card: () => ui.createCard({ title: '工作区概览', body: '3 条规则 · 1 处冲突 · 最后检查 刚刚' }),
    'list-row': () =>
      ui.createList({
        children: [
          ui.createListRow({
            title: '快照保存目录',
            meta: '今天',
            onClick: say('打开整行：快照保存目录'),
            action: btn('移除', say('仅触发行尾动作：移除（未误触整行）', 'warn')),
          }),
          ui.createListRow({
            title: '文件命名格式',
            meta: '昨天',
            onClick: say('打开整行：文件命名格式'),
          }),
        ],
      }),
    'status-indicator': () =>
      el(
        'div',
        { className: 'demo-inline-row' },
        ['running', 'wait', 'error', 'done', 'idle'].map((state) => ui.createStatusIndicator({ state })),
      ),
    feedback: () =>
      ui.createEmptyState({
        title: '未找到异常',
        description: '请尝试调整筛选条件。',
        actionLabel: '查看全部',
        onAction: say('已重置为全部 3 条记录', 'ok'),
      }),
    'execution-trace': () =>
      ui.createExecutionTrace({
        steps: [
          { title: '读取规则快照', state: 'done', stateLabel: '完成', detail: 'workspace/snapshots' },
          { title: '核对冲突目标', state: 'running', stateLabel: '执行中', detail: '等待只读校验回执' },
        ],
      }),
    tooltip: () =>
      el('div', { className: 'demo-inline-row' }, [
        ui.createTooltip({ target: ui.createKbd('⌘ K'), text: '打开快速搜索' }),
        el('span', { className: 'demo-status' }, '悬停或聚焦查看提示'),
      ]),
  };

  renderCardNodes((staticDemos[spec.id] || (() => ui.createCard({ title: spec.title, body: spec.role })))());
  return wrap;
}

function buildGallery() {
  const grid = $('#gallery-grid');
  const filterHost = $('#layer-filters');
  const counts = { all: registry.primitives.length };
  for (const p of registry.primitives) counts[p.layer] = (counts[p.layer] || 0) + 1;

  for (const [key, meta] of Object.entries(LAYER_META)) {
    if (!counts[key]) continue;
    const chip = el(
      'button',
      {
        type: 'button',
        className: 'filter-chip',
        'data-layer-filter': key,
        'aria-pressed': String(key === activeLayer),
        onClick: () => {
          activeLayer = key;
          filterHost.querySelectorAll('button').forEach((b) => {
            b.setAttribute('aria-pressed', String(b.dataset.layerFilter === activeLayer));
          });
          grid.querySelectorAll('[data-primitive-card]').forEach((card) => {
            card.hidden = activeLayer !== 'all' && card.dataset.layer !== activeLayer;
          });
        },
      },
      `${meta.label} (${counts[key]})`,
    );
    filterHost.append(chip);
  }

  // Narrow-slot live toggle
  $('#gallery-width').append(
    ui.createSegmentedControl({
      ariaLabel: '组件预览宽度模式',
      value: 'fluid',
      options: [
        { value: 'fluid', label: '自适应' },
        { value: 'narrow', label: '320px 右栏窄屏' },
      ],
      onChange: (val) => {
        grid.classList.toggle('is-narrow', val === 'narrow');
      },
    }),
  );

  // Quick-jump dropdown
  const select = $('#primitive');
  select.add(new Option('全部组件（跳转）', ''));
  for (const spec of registry.primitives) {
    select.add(new Option(spec.title, spec.id));
  }
  select.onchange = () => {
    const id = select.value;
    if (!id) return;
    if (activeLayer !== 'all') {
      filterHost.querySelector('[data-layer-filter="all"]')?.click();
    }
    const card = grid.querySelector(`[data-primitive-card="${id}"]`);
    if (card) {
      grid.querySelectorAll('.is-highlighted').forEach((n) => n.classList.remove('is-highlighted'));
      card.classList.add('is-highlighted');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.querySelector('h2')?.setAttribute('tabindex', '-1');
      card.querySelector('h2')?.focus({ preventScroll: true });
      setTimeout(() => card.classList.remove('is-highlighted'), 2200);
    }
  };

  for (const spec of registry.primitives) {
    const isJourney = spec.layer === 'journey';
    const layerLabel = LAYER_META[spec.layer]?.label || spec.layer;
    const installCmd = `npx --no-install dsh-ui init --flavor dom\nnpx --no-install dsh-ui add ${spec.id}`;
    const card = el(
      'article',
      {
        className: 'comp-card',
        'data-primitive-card': spec.id,
        'data-layer': spec.layer,
      },
      [
        el('div', { className: 'comp-head' }, [
          el('div', { className: 'comp-title-row' }, [
            el('h2', {}, spec.title),
            el('span', { className: 'comp-layer-tag' + (isJourney ? ' comp-layer-tag--journey' : '') }, layerLabel),
          ]),
          el('p', { className: 'comp-desc' }, PRIMITIVE_DESC[spec.id] || spec.role),
        ]),
        el('div', { className: 'comp-stage' }, [createLiveDemo(spec)]),
        el('details', { className: 'comp-code' }, [
          el('summary', {}, '查看安装命令与工厂接口'),
          el('div', { className: 'comp-code-body' }, [
            snippet(installCmd),
            el('p', { className: 'comp-factory-meta' }, `Host React: ${spec.factories.react.join(', ')}\nDOM: ${spec.factories.dom.join(', ')}`),
          ]),
        ]),
      ],
    );
    grid.append(card);
  }
}

/* ============================================================
 * Slot Reference Lab (#lab) — Preserves exact ?fixture contract
 * ============================================================ */
const sample = $('#sample');
function resize() {
  const width = Number($('#size').value);
  $('#inspector-workbench .window').style.width = (width || 1080) + 'px';
}
for (const width of cfg.widths) $('#size').add(new Option(width + ' px', width));
$('#size').onchange = resize;
new ResizeObserver(() => {
  $('#width').value = '实际宽度 ' + sample.clientWidth + ' px';
}).observe(sample);

function hint() {
  const { phase } = store.get();
  const fault = $('#fault').value;
  const stages = {
    idle: '点「检查规则」找出冲突。',
    checking: '正在读取规则。',
    failed: '读取失败，请恢复正常回执再重试。',
    applying: '正在提交，请稍候。',
    unknown: '点「核对结果」，只读回刚才的修改，避免重复提交。',
    verifying: '正在核对这一次提交。',
    done: '已核对，修改已生效。重置示例可再试一次。',
    conflict: '来源有变化。恢复正常回执，重新读取后再决定。',
  };
  const tips = {
    lost: '点「应用 1 项变更」，试试写入成功却没收到回执的情况。',
    none: '点「应用 1 项变更」，查看正常回执。',
    offline: '点「重新检查」模拟读取失败。',
    conflict: '点「应用 1 项变更」，模拟来源在提交前发生变化。',
  };
  $('#hint').textContent =
    slot === 'settings.section'
      ? fault === 'offline'
        ? '切换「只看异常」模拟保存失败，检查原设置是否保留。'
        : '切换「只看异常」，再回到主面板查看筛选。'
      : stages[phase] ||
        (slot === 'actionCards' && fault === 'offline' ? '切回主面板，点「重新检查」模拟读取失败。' : tips[fault]);
}
$('#fault').onchange = hint;

function mount() {
  cleanup?.();
  cleanup = mountInspector(sample, store, slot);
  hint();
  applyTheme();
}

function reset(preview) {
  unsubscribe?.();
  store = createInspector(demoAdapter({ fault: () => $('#fault').value }), { preview });
  unsubscribe = store.subscribe(hint);
  mount();
}
$('#reset').onclick = () => reset(false);

$('#slots').append(
  ui.createSegmentedControl({
    options: registry.templates.map((t, i) => ({ value: t.slot, label: SLOT_LABELS[i] })),
    value: slot,
    ariaLabel: '插件槽位',
    onChange: (value) => {
      slot = value;
      $('#size').value = String({ 'sidebar.right.pane.tab': 320, actionCards: 480, 'settings.section': 560 }[slot] || 0);
      resize();
      mount();
    },
  }),
);

function mountTriage() {
  triageCleanup?.();
  const tStore = createReadingTriage(readingAdapter({ fault: () => $('#triage-fault').value }));
  triageCleanup = mountReadingTriage($('#triage-stage'), tStore);
  applyTheme();
}
$('#triage-reset').onclick = mountTriage;
$('#triage-fault').onchange = () => {
  $('#triage-hint').textContent =
    $('#triage-fault').value === 'write-error'
      ? '已开启模拟写入失败：点「标为已读」将诚实报错并保留原条目与焦点。'
      : '按回车或点击「标为已读」，焦点自动顺移到下一条（不会掉回页面顶部）。';
};

$('#task-switch').append(
  ui.createSegmentedControl({
    ariaLabel: '选择参考任务',
    value: activeTask,
    options: [
      { value: 'inspector', label: '规则检查与防重发（4 槽位）' },
      { value: 'reading-triage', label: '右栏阅读快筛（2.7 零弹窗）' },
    ],
    onChange: (next) => {
      activeTask = next;
      $('#inspector-workbench').hidden = activeTask !== 'inspector';
      $('#triage-workbench').hidden = activeTask !== 'reading-triage';
      if (activeTask === 'reading-triage' && !triageCleanup) mountTriage();
    },
  }),
);

/* ============================================================
 * Guide & Real Benchmark Tab (#guide)
 * ============================================================ */
let guideBuilt = false;
function buildGuide() {
  if (!guideBuilt) {
    guideBuilt = true;
    $('#guide-prompt').replaceChildren(snippet(CREATOR_PROMPT, '创造模式一句话口令'));
    $('#guide-slots').append(
      ui.createSegmentedControl({
        ariaLabel: '选择模板槽位',
        value: slot,
        options: registry.templates.map((t, i) => ({ value: t.slot, label: SLOT_LABELS[i] })),
        onChange: (value) => {
          slot = value;
          renderHandoff();
        },
      }),
    );
  }
  renderHandoff();
}

function renderHandoff() {
  const template = registry.templates.find((t) => t.slot === slot) || registry.templates[0];
  const name = SLOT_LABELS[cfg.slots.indexOf(slot)] || SLOT_LABELS[0];
  const cli = 'npx --no-install dsh-ui';
  const args = ' template ' + template.id + ' ./example';
  const cmd = cli + args;
  const task =
    slot === 'actionCards'
      ? '验证只记录一次确认，决策后隐藏按钮。'
      : slot === 'settings.section'
        ? '验证开关与保存结果一致。'
        : '先筛选异常，模拟写入后丢失回执，核对新目录，确认只提交一次。';
  const files = slot === 'actionCards' ? 'tasks/inspector/proposal.js' : 'tasks/inspector/model.js 和 view.js';
  const notes =
    '为 DeepSeek Harness 制作' +
    name +
    '。在空目录用 dsh-ui ' +
    registry.version +
    ' 生成 ' +
    template.id +
    '。先读生成目录中的 DESIGN.md，用 dsh-ui journey 核对减法契约，编辑 ' +
    files +
    '，保留宿主 React 和卸载清理。' +
    task +
    '审阅本地代码后，在生成目录运行 node prepare.mjs 和 npx --no-install dsh-ui audit case.json --trust。换成真实业务后变更用例并复跑，分别报告本地模拟和真实宿主的验证结果。';

  $('#handoff').replaceChildren(
    el('h3', {}, `${name} · ${template.id}`),
    el('p', {}, `${template.summary}。${task}`),
    el('h3', {}, '在自己的项目里生成模板（Node >= 22.13）'),
    snippet(
      `npm install -D @oxmumu3/dsh-ui@${registry.version}\n${cli} --version\n${cmd} --dry-run\n${cmd}`,
    ),
    el('h3', {}, '本地构建与自动体检（需本地安装 Playwright）'),
    snippet(
      `npm install -D esbuild@0.28.2 react@19.3.1 react-dom@19.3.1 playwright@1.66.0\nnpx --no-install playwright install chromium --only-shell\nnode ./example/prepare.mjs\n${cli} scan ./example/preview.html --trust\n${cli} audit ./example/case.json --trust`,
    ),
    el('details', {}, [
      el('summary', {}, '查看开发者模板任务说明'),
      ui.createCodeSnippet({ code: notes, language: '任务说明' }),
    ]),
    el('details', {}, [
      el('summary', {}, `查看界面源码 · ${cfg.entry}`),
      ui.createCodeSnippet({ language: 'JavaScript', code: source }),
    ]),
  );
  applyTheme();
}

function panel(id) {
  activePanel = id;
  for (const btn of document.querySelectorAll('.mast nav button')) {
    const active = btn.dataset.panel === id;
    btn.setAttribute('aria-pressed', String(active));
    $('#' + btn.dataset.panel).hidden = !active;
  }
  if (id === 'guide') buildGuide();
  if (id === 'lab' && activeTask === 'reading-triage' && !triageCleanup) mountTriage();
  applyTheme();
}

for (const b of document.querySelectorAll('.mast nav button')) {
  b.onclick = () => panel(b.dataset.panel);
}
$('#take').onclick = () => {
  panel('guide');
  $('#guide h1').tabIndex = -1;
  $('#guide h1').focus();
};

buildGallery();
reset(true);

if (isFixture) {
  document.body.classList.add('fixture');
  panel('lab');
} else {
  panel('gallery');
}
applyTheme();
