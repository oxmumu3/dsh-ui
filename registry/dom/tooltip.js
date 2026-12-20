import { el } from './_dom.js';

let tooltipSeq = 0;

export function createKbd(input = '') {
  const text =
    input && typeof input === 'object' && !(input instanceof Node) && !Array.isArray(input)
      ? (input.children ?? input.text ?? input.label ?? '')
      : input;
  return el('kbd', { className: 'dui-kbd' }, text);
}

export function createTooltip({ text = '', id, target = null, children = null } = {}) {
  const anchor = target !== null && target !== undefined ? target : children;
  const bubbleId = id || `dui-tooltip-${++tooltipSeq}`;
  if (anchor && typeof anchor.setAttribute === 'function' && !anchor.getAttribute?.('aria-describedby')) {
    anchor.setAttribute('aria-describedby', bubbleId);
  }
  const wrap = el(
    'span',
    {
      className: 'dui-tooltip-wrap',
      onKeydown: (e) => {
        if (e.key === 'Escape') wrap.setAttribute('data-dismissed', 'true');
      },
      onMouseenter: () => wrap.removeAttribute('data-dismissed'),
      onFocusin: () => wrap.removeAttribute('data-dismissed'),
    },
    [anchor, el('span', { id: bubbleId, className: 'dui-tooltip-bubble', role: 'tooltip' }, text)],
  );
  return wrap;
}
