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
  loading = false,
  disabled = false,
  onConfirm,
  onDismiss,
  body = null,
  children = null,
} = {}) {
  let expanded = false;
  const text = String(summary || '');
  const needsFold = countGraphemeUnits(text) > 260;
  const foldedText = needsFold ? `${Array.from(text).slice(0, 120).join('')}…` : text;
  const content = children !== null && children !== undefined ? children : body;
  const isLocked = Boolean(disabled || loading);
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
        '展开详情',
      )
    : null;

  function syncSummary() {
    summaryNode.textContent = !needsFold || expanded ? text : foldedText;
    if (toggleBtn) toggleBtn.textContent = expanded ? '收起' : '展开详情';
  }
  syncSummary();

  return el(
    'section',
    {
      className: 'dui-action-card',
      'aria-label': title ? String(title) : undefined,
      'aria-busy': loading ? 'true' : undefined,
    },
    [
      el('div', { className: 'dui-action-card-head' }, [
        el('h3', { className: 'dui-action-card-title' }, title),
        decision ? el('span', { className: 'dui-action-card-decision' }, decision) : null,
      ]),
      text ? el('div', { className: 'dui-action-card-summary' }, [summaryNode, toggleBtn]) : null,
      scope ? el('div', { className: 'dui-approval-scope' }, scope) : null,
      content,
      !decision
        ? el('div', { className: 'dui-action-card-actions' }, [
            el('div', { className: 'dui-action-card-btns' }, [
              onDismiss
                ? el(
                    'button',
                    {
                      type: 'button',
                      className: 'dui-btn dui-btn--base dui-btn--ghost',
                      disabled: isLocked,
                      'aria-disabled': isLocked ? 'true' : undefined,
                      onClick: isLocked ? undefined : onDismiss,
                    },
                    dismissLabel,
                  )
                : null,
              onConfirm
                ? el(
                    'button',
                    {
                      type: 'button',
                      className: 'dui-btn dui-btn--base dui-btn--primary',
                      disabled: isLocked,
                      'aria-disabled': isLocked ? 'true' : undefined,
                      'aria-busy': loading ? 'true' : undefined,
                      onClick: isLocked ? undefined : onConfirm,
                    },
                    loading ? '处理中…' : confirmLabel,
                  )
                : null,
            ]),
          ])
        : null,
    ],
  );
}
