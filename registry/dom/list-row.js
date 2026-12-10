import { el } from './_dom.js';

export function createList({ children = [], className = '' } = {}) {
  return el('div', { className: `dui-list${className ? ` ${className}` : ''}` }, children);
}

export function createListRow({ leading = null, title = '', subtitle = '', meta = '', action = null, onClick } = {}) {
  return el(
    'div',
    {
      className: `dui-row${onClick ? ' dui-row--interactive' : ''}`,
      role: onClick ? 'button' : undefined,
      tabindex: onClick ? '0' : undefined,
      onClick,
      onKeydown: onClick
        ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClick(e);
            }
          }
        : undefined,
    },
    [
      el('div', { className: 'dui-row-main' }, [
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
