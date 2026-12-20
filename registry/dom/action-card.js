import { el } from './_dom.js';

export function countGraphemeUnits(text = '') {
  let units = 0;
  for (const ch of String(text)) {
    units += /[\u2E80-\u9FFF\uF900-\uFAFF]/.test(ch) ? 2 : 1;
  }
  return units;
}

export function createActionCard({
  title = '',
  summary = '',
  scope = '',
  confirmLabel = '执行建议',
  dismissLabel = '暂不需要',
  decision = null,
  onConfirm,
  onDismiss,
  body = null,
} = {}) {
  let expanded = false;
  const needsFold = countGraphemeUnits(summary) > 260;
  const summaryNode = el('span');
  const toggleBtn = needsFold
    ? el(
        'button',
        {
          type: 'button',
          className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
          onClick: () => {
            expanded = !expanded;
            syncSummary();
          },
        },
        '展开详情'
      )
    : null;

  function syncSummary() {
    summaryNode.textContent = !needsFold || expanded ? summary : `${summary.slice(0, 120)}…`;
    if (toggleBtn) toggleBtn.textContent = expanded ? '收起' : '展开详情';
  }
  syncSummary();

  return el('section', { className: 'dui-action-card', 'aria-label': title }, [
    el('div', { className: 'dui-action-card-head' }, [
      el('h3', { className: 'dui-action-card-title' }, title),
      decision ? el('span', { className: 'dui-action-card-decision' }, decision) : null,
    ]),
    summary ? el('div', { className: 'dui-action-card-summary' }, [summaryNode, toggleBtn]) : null,
    scope ? el('div', { className: 'dui-approval-scope' }, scope) : null,
    body,
    !decision
      ? el('div', { className: 'dui-action-card-actions' }, [
          el('div', { className: 'dui-action-card-btns' }, [
            onDismiss
              ? el('button', { type: 'button', className: 'dui-btn dui-btn--base dui-btn--ghost', onClick: onDismiss }, dismissLabel)
              : null,
            onConfirm
              ? el('button', { type: 'button', className: 'dui-btn dui-btn--base dui-btn--primary', onClick: onConfirm }, confirmLabel)
              : null,
          ]),
        ])
      : null,
  ]);
}
