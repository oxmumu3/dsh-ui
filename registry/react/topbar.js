/**
 * Host-React Topbar primitive (single-line masthead with window-drag and clearance support).
 */
export function createTopbar(React) {
  const h = React.createElement;
  return function Topbar({ brand = 'Plugin', tabs = null, right = null, draggable = true }) {
    return h(
      'header',
      {
        className: 'dui-topbar',
        'data-window-drag': draggable ? 'true' : undefined,
      },
      h(
        'div',
        { className: 'dui-topbar-left' },
        h('span', { className: 'dui-topbar-brand' }, brand),
        tabs
      ),
      right ? h('div', { className: 'dui-topbar-right' }, right) : null
    );
  };
}
