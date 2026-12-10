/**
 * Host-React Dialog primitive (native top-layer <dialog>, Esc dismissal, backdrop light-dismiss).
 */
export function createDialog(React) {
  const h = React.createElement;
  return function Dialog({ open = false, title = '确认操作', onClose, footer = null, children }) {
    const ref = React.useRef(null);

    React.useEffect(() => {
      const node = ref.current;
      if (!node) return;
      if (open && !node.open && typeof node.showModal === 'function') {
        node.showModal();
      } else if (!open && node.open && typeof node.close === 'function') {
        node.close();
      }
    }, [open]);

    return h(
      'dialog',
      {
        ref,
        className: 'dui-dialog',
        'aria-modal': 'true',
        'aria-label': title,
        onCancel: (e) => {
          e.preventDefault();
          if (typeof onClose === 'function') onClose();
        },
        onClick: (e) => {
          if (e.target === ref.current && typeof onClose === 'function') onClose();
        },
      },
      h(
        'div',
        { className: 'dui-dialog-head' },
        h('h3', { className: 'dui-dialog-title' }, title),
        h(
          'button',
          {
            type: 'button',
            className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
            'aria-label': '关闭弹窗',
            onClick: onClose,
          },
          '关闭'
        )
      ),
      h('div', { className: 'dui-dialog-body' }, children),
      footer ? h('div', { className: 'dui-dialog-foot' }, footer) : null
    );
  };
}
