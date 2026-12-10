import { el } from './_dom.js';

export function createToast({ message = '', undoLabel = '撤回', onUndo, onDismiss } = {}) {
  const dismiss = () => {
    toast.remove();
    if (typeof onDismiss === 'function') onDismiss();
  };
  const toast = el(
    'div',
    { className: 'dui-toast', role: 'status', 'aria-live': 'polite' },
    [
      el('span', { className: 'dui-toast-msg' }, message),
      onUndo
        ? el(
            'button',
            {
              type: 'button',
              className: 'dui-btn dui-btn--base dui-btn--ghost dui-toast-action',
              onClick: () => {
                onUndo();
                dismiss();
              },
            },
            undoLabel
          )
        : null,
      el(
        'button',
        {
          type: 'button',
          className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
          style: 'color: var(--dui-toast-ink)',
          'aria-label': '关闭提示',
          onClick: dismiss,
        },
        '关闭'
      ),
    ]
  );
  return toast;
}

export function createEmptyState({ title = '暂无条目', description = '', actionLabel = '', onAction } = {}) {
  return el('div', { className: 'dui-empty' }, [
    el('div', { className: 'dui-empty-title' }, title),
    description ? el('p', { className: 'dui-empty-desc' }, description) : null,
    actionLabel && onAction
      ? el(
          'button',
          { type: 'button', className: 'dui-btn dui-btn--base dui-btn--secondary', onClick: onAction },
          actionLabel
        )
      : null,
  ]);
}

export function createSkeleton({ width = '100%', height = 14 } = {}) {
  const h = typeof height === 'number' ? `${height}px` : height;
  return el('span', { className: 'dui-skeleton', 'aria-hidden': 'true', style: `width:${width};height:${h}` });
}
