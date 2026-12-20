/**
 * Host-React Card primitive (flat single surface, zero nested card-in-card cages).
 */
export function createCard(React) {
  const h = React.createElement;
  return function Card({ title = null, meta = null, flush = false, body = null, footer = null, className = '', children }) {
    const content = children !== undefined && children !== null ? children : body;
    return h(
      'section',
      { className: `dui-card${flush ? ' dui-card--flush' : ''}${className ? ` ${className}` : ''}` },
      title || meta
        ? h(
            'div',
            { className: 'dui-card-head' },
            title ? h('h3', { className: 'dui-card-title' }, title) : h('span', null),
            meta ? h('span', { className: 'dui-card-meta' }, meta) : null,
          )
        : null,
      content ? h('div', { className: 'dui-card-body' }, content) : null,
      footer ? h('div', { className: 'dui-card-foot' }, footer) : null,
    );
  };
}
