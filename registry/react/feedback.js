/**
 * Host-React Feedback primitives: Toast (with Undo + aria-live), EmptyState, Skeleton.
 */
export function createFeedback(React) {
  const h = React.createElement;

  function Toast({ message, undoLabel = '撤回', onUndo, onDismiss }) {
    const [dismissed, setDismissed] = React.useState(false);
    const prevMsgRef = React.useRef(message);
    if (prevMsgRef.current !== message) {
      prevMsgRef.current = message;
      if (dismissed) setDismissed(false);
    }
    if (!message || dismissed) return null;
    const close = () => {
      setDismissed(true);
      if (typeof onDismiss === 'function') onDismiss();
    };
    return h(
      'div',
      { className: 'dui-toast', role: 'status', 'aria-live': 'polite' },
      h('span', { className: 'dui-toast-msg' }, message),
      onUndo
        ? h(
            'button',
            {
              type: 'button',
              className: 'dui-btn dui-btn--base dui-btn--ghost dui-toast-action',
              onClick: () => {
                onUndo();
                close();
              },
            },
            undoLabel,
          )
        : null,
      h(
        'button',
        {
          type: 'button',
          className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
          style: { color: 'var(--dui-toast-ink)' },
          'aria-label': '关闭提示',
          onClick: close,
        },
        '关闭',
      ),
    );
  }

  function EmptyState({ title = '暂无条目', description, actionLabel, onAction }) {
    return h(
      'div',
      { className: 'dui-empty' },
      h('div', { className: 'dui-empty-title' }, title),
      description ? h('p', { className: 'dui-empty-desc' }, description) : null,
      actionLabel && onAction
        ? h(
            'button',
            {
              type: 'button',
              className: 'dui-btn dui-btn--base dui-btn--secondary',
              onClick: onAction,
            },
            actionLabel,
          )
        : null,
    );
  }

  function Skeleton({ width = '100%', height = 14 }) {
    return h('span', {
      className: 'dui-skeleton',
      'aria-hidden': 'true',
      style: { width, height: typeof height === 'number' ? `${height}px` : height },
    });
  }

  return { Toast, EmptyState, Skeleton };
}
