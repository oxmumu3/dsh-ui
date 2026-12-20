/**
 * Host-React List & ListRow primitives (uniform scannable cadence, tabular metadata).
 */
export function createListRow(React) {
  const h = React.createElement;
  function List({ children, className = '' }) {
    return h('div', { className: `dui-list${className ? ` ${className}` : ''}` }, children);
  }
  function ListRow({ leading = null, title, subtitle = null, meta = null, action = null, onClick }) {
    const activate = onClick ? {
      role: 'button',
      tabIndex: 0,
      onClick,
      onKeyDown(e) {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick(e);
        }
      },
    } : {};
    // A trailing action must not be nested in the row's button.
    return h(
      'div',
      {
        className: `dui-row${onClick ? ' dui-row--interactive' : ''}`,
        ...(!action && activate),
      },
      h(
        'div',
        { className: 'dui-row-main', ...(action && activate) },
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
