/**
 * Host-React Tooltip & Kbd primitives (--dsw-alias-tooltip-* surface).
 */
let tooltipSeq = 0;

export function createTooltip(React) {
  const h = React.createElement;
  function Kbd({ text, label, children }) {
    return h('kbd', { className: 'dui-kbd' }, children ?? text ?? label);
  }
  function Tooltip({ text = '', id, target = null, children }) {
    const [dismissed, setDismissed] = React.useState(false);
    const idRef = React.useRef(null);
    if (!idRef.current) idRef.current = id || `dui-tooltip-${++tooltipSeq}`;
    const bubbleId = id || idRef.current;
    const anchor = children !== undefined && children !== null ? children : target;
    return h(
      'span',
      {
        className: 'dui-tooltip-wrap',
        'data-dismissed': dismissed ? 'true' : undefined,
        onKeyDown: (e) => {
          if (e.key === 'Escape') setDismissed(true);
        },
        onMouseEnter: () => dismissed && setDismissed(false),
        onFocus: () => dismissed && setDismissed(false),
      },
      anchor,
      h('span', { id: bubbleId, className: 'dui-tooltip-bubble', role: 'tooltip' }, text),
    );
  }
  return { Tooltip, Kbd };
}
