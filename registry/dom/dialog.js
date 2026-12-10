import { el } from './_dom.js';

export function attachLightDismiss(dialog, onClose) {
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (typeof dialog.close === 'function') dialog.close();
    if (typeof onClose === 'function') onClose();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      if (typeof dialog.close === 'function') dialog.close();
      if (typeof onClose === 'function') onClose();
    }
  });
}

export function createDialog({ title = '确认操作', body = null, footer = null, onClose } = {}) {
  let lastTrigger = null;
  const closeDialog = () => {
    if (typeof dlg.close === 'function' && dlg.open) dlg.close();
    if (typeof onClose === 'function') onClose();
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  };

  const dlg = el(
    'dialog',
    { className: 'dui-dialog', 'aria-modal': 'true', 'aria-label': title },
    [
      el('div', { className: 'dui-dialog-head' }, [
        el('h3', { className: 'dui-dialog-title' }, title),
        el(
          'button',
          {
            type: 'button',
            className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
            'aria-label': '关闭弹窗',
            onClick: closeDialog,
          },
          '关闭'
        ),
      ]),
      el('div', { className: 'dui-dialog-body' }, body),
      footer ? el('div', { className: 'dui-dialog-foot' }, footer) : null,
    ]
  );

  attachLightDismiss(dlg, () => {
    if (typeof onClose === 'function') onClose();
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  });

  dlg.openModal = (trigger = document.activeElement) => {
    lastTrigger = trigger || null;
    if (typeof dlg.showModal === 'function' && !dlg.open) dlg.showModal();
  };
  dlg.closeModal = closeDialog;
  return dlg;
}
