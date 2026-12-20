/**
 * Host-React Dialog primitive (native top-layer <dialog>, Esc dismissal, drag-safe backdrop light-dismiss, trigger focus restoration).
 */
let dialogSeq = 0;

export function createDialog(React) {
  const h = React.createElement;
  return function Dialog({ open = false, title = '确认操作', id, onClose, footer = null, body = null, children }) {
    const ref = React.useRef(null);
    const lastTriggerRef = React.useRef(null);
    const wasOpenRef = React.useRef(false);
    const downTargetRef = React.useRef(null);
    const titleIdRef = React.useRef(null);
    if (!titleIdRef.current) {
      titleIdRef.current = id ? `${id}-title` : `dui-dialog-title-${++dialogSeq}`;
    }
    const titleId = id ? `${id}-title` : titleIdRef.current;
    const content = children !== undefined && children !== null ? children : body;

    const restoreTriggerFocus = () => {
      const trigger = lastTriggerRef.current;
      lastTriggerRef.current = null;
      if (trigger && trigger.isConnected !== false && typeof trigger.focus === 'function') {
        trigger.focus();
      }
    };

    React.useEffect(() => {
      const node = ref.current;
      if (!node) return;
      if (open) {
        if (!wasOpenRef.current) {
          if (typeof document !== 'undefined' && document.activeElement && !node.contains(document.activeElement)) {
            lastTriggerRef.current = document.activeElement;
          }
          wasOpenRef.current = true;
        }
        if (!node.open) {
          if (typeof node.showModal === 'function') node.showModal();
          else if (typeof node.setAttribute === 'function') node.setAttribute('open', '');
        }
      } else if (wasOpenRef.current || node.open) {
        wasOpenRef.current = false;
        if (typeof node.close === 'function' && node.open) node.close();
        else if (typeof node.removeAttribute === 'function') node.removeAttribute('open');
        restoreTriggerFocus();
      }
    }, [open]);

    React.useEffect(
      () => () => {
        if (wasOpenRef.current) {
          wasOpenRef.current = false;
          restoreTriggerFocus();
        }
      },
      [],
    );

    const recordDown = (e) => {
      downTargetRef.current = e.target;
    };

    return h(
      'dialog',
      {
        id,
        ref,
        className: 'dui-dialog',
        'aria-modal': 'true',
        'aria-labelledby': title ? titleId : undefined,
        onPointerDown: recordDown,
        onMouseDown: recordDown,
        onCancel: (e) => {
          e.preventDefault();
          if (typeof onClose === 'function') onClose();
        },
        onClick: (e) => {
          const startedOnBackdrop = downTargetRef.current === null || downTargetRef.current === ref.current;
          downTargetRef.current = null;
          if (e.target === ref.current && startedOnBackdrop && typeof onClose === 'function') {
            onClose();
          }
        },
      },
      h(
        'div',
        { className: 'dui-dialog-head' },
        h('h3', { id: titleId, className: 'dui-dialog-title' }, title),
        h(
          'button',
          {
            type: 'button',
            className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
            'aria-label': '关闭弹窗',
            onClick: () => typeof onClose === 'function' && onClose(),
          },
          '关闭',
        ),
      ),
      h('div', { className: 'dui-dialog-body' }, content),
      footer ? h('div', { className: 'dui-dialog-foot' }, footer) : null,
    );
  };
}
