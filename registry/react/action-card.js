/**
 * Host-React ActionCard primitive aligned with DSH ctx.actionCards.register turn-tail contract.
 * Counts CJK graphemes as width 2 (~260 units fold threshold per DSH spec).
 */
export function countGraphemeUnits(text = '') {
  let units = 0;
  for (const ch of String(text)) {
    units += /[\u2E80-\u9FFF\uF900-\uFAFF]/.test(ch) ? 2 : 1;
  }
  return units;
}

export function createActionCard(React) {
  const h = React.createElement;
  return function ActionCard({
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
    children,
  }) {
    const [expanded, setExpanded] = React.useState(false);
    const text = String(summary || '');
    const needsFold = countGraphemeUnits(text) > 260;
    const shownSummary = !needsFold || expanded ? text : `${Array.from(text).slice(0, 120).join('')}…`;
    const content = children !== undefined && children !== null ? children : body;
    const isLocked = Boolean(disabled || loading);

    return h(
      'section',
      {
        className: 'dui-action-card',
        'aria-label': title ? String(title) : undefined,
        'aria-busy': loading ? 'true' : undefined,
      },
      h(
        'div',
        { className: 'dui-action-card-head' },
        h('h3', { className: 'dui-action-card-title' }, title),
        decision ? h('span', { className: 'dui-action-card-decision' }, decision) : null,
      ),
      text
        ? h(
            'div',
            { className: 'dui-action-card-summary' },
            shownSummary,
            needsFold
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
                    onClick: () => setExpanded(!expanded),
                  },
                  expanded ? '收起' : '展开详情',
                )
              : null,
          )
        : null,
      scope ? h('div', { className: 'dui-approval-scope' }, scope) : null,
      content,
      !decision
        ? h(
            'div',
            { className: 'dui-action-card-actions' },
            h(
              'div',
              { className: 'dui-action-card-btns' },
              onDismiss
                ? h(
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
                ? h(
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
            ),
          )
        : null,
    );
  };
}
