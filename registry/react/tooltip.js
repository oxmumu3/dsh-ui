/**
 * Host-React Tooltip & Kbd primitives (--dsw-alias-tooltip-* surface).
 */
export function createTooltip(React) {
  const h = React.createElement;
  function Kbd({ children }) {
    return h('kbd', { className: 'dui-kbd' }, children);
  }
  function Tooltip({ text, children }) {
    return h(
      'span',
      { className: 'dui-tooltip-wrap' },
      children,
      h('span', { className: 'dui-tooltip-bubble', role: 'tooltip' }, text)
    );
  }
  return { Tooltip, Kbd };
}
