import { el } from './_dom.js';

let dialogSeq = 0;

export function attachLightDismiss(dialog, onClose) {
  let downTarget = null;
  const recordDown = (e) => {
    downTarget = e.target;
  };
  dialog.addEventListener('pointerdown', recordDown);
  dialog.addEventListener('mousedown', recordDown);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    if (typeof onClose === 'function') onClose();
  });
  dialog.addEventListener('click', (e) => {
    const startedOutsideContent = downTarget === null || downTarget === dialog;
    downTarget = null;
    if (e.target === dialog && startedOutsideContent) {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      if (typeof onClose === 'function') onClose();
    }
  });
}

export function createDialog({ title = '确认操作', id, body = null, children = null, footer = null, onClose } = {}) {
  let lastTrigger = null;
  const titleId = id ? `${id}-title` : `dui-dialog-title-${++dialogSeq}`;
  const content = children !== null && children !== undefined ? children : body;

  const restoreFocus = () => {
    const trigger = lastTrigger;
    lastTrigger = null;
    if (trigger && trigger.isConnected !== false && typeof trigger.focus === 'function') {
      trigger.focus();
    }
  };

  const closeDialog = () => {
    const wasOpen = Boolean(dlg.open || dlg.hasAttribute('open'));
    if (typeof dlg.close === 'function' && dlg.open) dlg.close();
    else dlg.removeAttribute('open');
    if (wasOpen && typeof onClose === 'function') onClose();
    restoreFocus();
  };

  const dlg = el(
    'dialog',
    {
      id,
      className: 'dui-dialog',
      'aria-modal': 'true',
      'aria-labelledby': title ? titleId : undefined,
    },
    [
      el('div', { className: 'dui-dialog-head' }, [
        el('h3', { id: titleId, className: 'dui-dialog-title' }, title),
        el(
          'button',
          {
            type: 'button',
            className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
            'aria-label': '关闭弹窗',
            onClick: closeDialog,
          },
          '关闭',
        ),
      ]),
      el('div', { className: 'dui-dialog-body' }, content),
      footer ? el('div', { className: 'dui-dialog-foot' }, footer) : null,
    ],
  );

  attachLightDismiss(dlg, () => {
    if (typeof onClose === 'function') onClose();
    restoreFocus();
  });

  dlg.openModal = (trigger = typeof document !== 'undefined' ? document.activeElement : null) => {
    lastTrigger = trigger || null;
    if (typeof dlg.showModal === 'function' && !dlg.open) dlg.showModal();
    else if (!dlg.open) dlg.setAttribute('open', '');
  };
  dlg.closeModal = closeDialog;
  return dlg;
}
