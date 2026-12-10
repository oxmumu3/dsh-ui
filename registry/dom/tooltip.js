import { el } from './_dom.js';

export function createKbd(text) {
  return el('kbd', { className: 'dui-kbd' }, text);
}

export function createTooltip({ text = '', target } = {}) {
  return el('span', { className: 'dui-tooltip-wrap' }, [
    target,
    el('span', { className: 'dui-tooltip-bubble', role: 'tooltip' }, text),
  ]);
}
