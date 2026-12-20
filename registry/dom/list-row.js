import { el } from './_dom.js';

export function createList({ children = [], className = '' } = {}) {
  return el('div', { className: `dui-list${className ? ` ${className}` : ''}` }, children);
}

export function createListRow({ leading = null, title = '', subtitle = '', meta = '', action = null, onClick } = {}) {
  const activate = onClick ? {
    role: 'button',
    tabindex: '0',
    onClick,
    onKeydown(e) {
      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        onClick(e);
      }
    },
  } : {};
  // A trailing action must not be nested in the row's button.
  return el(
    'div',
    {
      className: `dui-row${onClick ? ' dui-row--interactive' : ''}`,
      ...(!action && activate),
    },
    [
      el('div', { className: 'dui-row-main', ...(action && activate) }, [
        leading,
        el('div', { className: 'dui-row-copy' }, [
          el('div', { className: 'dui-row-title' }, title),
          subtitle ? el('div', { className: 'dui-row-sub' }, subtitle) : null,
        ]),
      ]),
      meta || action
        ? el('div', { className: 'dui-row-aside' }, [
            meta ? el('span', { className: 'dui-meta-num' }, meta) : null,
            action,
          ])
        : null,
    ]
  );
}
