/**
 * Host-React Section & Divider primitives (direct semantic heading, zero decorative eyebrows).
 */
export function createSection(React) {
  const h = React.createElement;
  function Divider({ className = '' }) {
    return h('hr', { className: `dui-divider${className ? ` ${className}` : ''}` });
  }
  function Section({ title, description = null, action = null, divider = false, children }) {
    return h(
      'section',
      { className: 'dui-section' },
      divider ? h(Divider, null) : null,
      title || action
        ? h(
            'div',
            { className: 'dui-section-head' },
            title ? h('h2', { className: 'dui-section-title' }, title) : h('span', null),
            action
          )
        : null,
      description ? h('p', { className: 'dui-section-desc' }, description) : null,
      children
    );
  }
  return { Section, Divider };
}
