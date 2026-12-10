/**
 * Host-React List & ListRow primitives (uniform scannable cadence, tabular metadata).
 */
export function createListRow(React) {
  const h = React.createElement;
  function List({ children, className = '' }) {
    return h('div', { className: `dui-list${className ? ` ${className}` : ''}` }, children);
  }
  function ListRow({ leading = null, title, subtitle = null, meta = null, action = null, onClick }) {
    return h(
      'div',
      {
        className: `dui-row${onClick ? ' dui-row--interactive' : ''}`,
        onClick,
        role: onClick ? 'button' : undefined,
        tabIndex: onClick ? 0 : undefined,
        onKeyDown: onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined,
      },
      h(
        'div',
        { className: 'dui-row-main' },
        leading,
        h(
          'div',
          { className: 'dui-row-copy' },
          h('div', { className: 'dui-row-title' }, title),
          subtitle ? h('div', { className: 'dui-row-sub' }, subtitle) : null
        )
      ),
      meta || action
        ? h(
            'div',
            { className: 'dui-row-aside' },
            meta ? h('span', { className: 'dui-meta-num' }, meta) : null,
            action
          )
        : null
    );
  }
  return { List, ListRow };
}
