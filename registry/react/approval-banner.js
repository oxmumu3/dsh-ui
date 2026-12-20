/**
 * Host-React ApprovalBanner primitive (explicit side-effect scope & reversibility boundary).
 */
export function createApprovalBanner(React) {
  const h = React.createElement;
  return function ApprovalBanner({
    title = '需要你确认后继续',
    scope,
    summary,
    risk = 'unknown',
    approveLabel = '允许此次操作',
    denyLabel = '拒绝',
    loading = false,
    disabled = false,
    onApprove,
    onDeny,
  }) {
    const riskText = risk === 'irreversible' ? '不可逆变更' : risk === 'reversible' ? '可撤回修改' : '未确认能否撤回';
    const isLocked = Boolean(disabled || loading);
    return h(
      'section',
      {
        className: 'dui-approval',
        'data-risk': risk,
        role: 'region',
        'aria-label': title ? String(title) : undefined,
        'aria-busy': loading ? 'true' : undefined,
      },
      h(
        'div',
        { className: 'dui-approval-head' },
        h('span', { className: 'dui-approval-title' }, title),
        h('span', { className: 'dui-meta-num' }, riskText),
      ),
      summary ? h('div', { className: 'dui-card-body' }, summary) : null,
      scope ? h('div', { className: 'dui-approval-scope' }, scope) : null,
      h(
        'div',
        { className: 'dui-approval-foot' },
        h(
          'div',
          { className: 'dui-action-card-btns' },
          onDeny
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dui-btn dui-btn--base dui-btn--ghost',
                  disabled: isLocked,
                  'aria-disabled': isLocked ? 'true' : undefined,
                  onClick: isLocked ? undefined : onDeny,
                },
                denyLabel,
              )
            : null,
          onApprove
            ? h(
                'button',
                {
                  type: 'button',
                  className: `dui-btn dui-btn--base ${risk === 'irreversible' ? 'dui-btn--danger' : 'dui-btn--primary'}`,
                  disabled: isLocked,
                  'aria-disabled': isLocked ? 'true' : undefined,
                  'aria-busy': loading ? 'true' : undefined,
                  onClick: isLocked ? undefined : onApprove,
                },
                loading ? '处理中…' : approveLabel,
              )
            : null,
        ),
      ),
    );
  };
}
