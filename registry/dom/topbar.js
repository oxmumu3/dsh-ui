import { el } from './_dom.js';

export function createTopbar({ brand = 'Plugin', tabs = null, right = null, draggable = true } = {}) {
  return el('header', {
    className: 'dui-topbar',
    'data-window-drag': draggable ? 'true' : undefined,
  }, [
    el('div', { className: 'dui-topbar-left' }, [
      el('span', { className: 'dui-topbar-brand' }, brand),
      tabs,
    ]),
    right ? el('div', { className: 'dui-topbar-right' }, right) : null,
  ]);
}
