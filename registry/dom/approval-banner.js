import { el } from './_dom.js';

export function createApprovalBanner({
  title = '需要你确认后继续',
  scope = '',
  summary = '',
  risk = 'unknown',
  approveLabel = '允许此次操作',
  denyLabel = '拒绝',
  onApprove,
  onDeny,
} = {}) {
  const riskText = risk === 'irreversible' ? '不可逆变更' : risk === 'reversible' ? '可撤回修改' : '未确认能否撤回';
  return el('section', { className: 'dui-approval', 'data-risk': risk, role: 'region', 'aria-label': title }, [
    el('div', { className: 'dui-approval-head' }, [
      el('span', { className: 'dui-approval-title' }, title),
      el('span', { className: 'dui-meta-num' }, riskText),
    ]),
    summary ? el('div', { className: 'dui-card-body' }, summary) : null,
    scope ? el('div', { className: 'dui-approval-scope' }, scope) : null,
    el('div', { className: 'dui-approval-foot' }, [
      el('span', { className: 'dui-meta-num' }, '此授权仅由界面操作触发，不自动放开后续任务'),
      el('div', { className: 'dui-action-card-btns' }, [
        onDeny
          ? el('button', { type: 'button', className: 'dui-btn dui-btn--base dui-btn--ghost', onClick: onDeny }, denyLabel)
          : null,
        onApprove
          ? el(
              'button',
              {
                type: 'button',
                className: `dui-btn dui-btn--base ${risk === 'irreversible' ? 'dui-btn--danger' : 'dui-btn--primary'}`,
                onClick: onApprove,
              },
              approveLabel
            )
          : null,
      ]),
    ]),
  ]);
}
