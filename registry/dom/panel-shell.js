import { el } from './_dom.js';

export function createPanelShell({
  skin = 'native',
  density = 'comfortable',
  dark = false,
  hostClearance = false,
  className = '',
  topbar = null,
  footer = null,
  children = [],
} = {}) {
  const inner = el('div', { className: 'dui-panel-inner' }, children);
  const scroll = el('div', { className: 'dui-panel-scroll' }, inner);
  const root = el('div', {
    className: `dui-root dui-panel${hostClearance ? ' dui-panel--host-clearance' : ''}${className ? ` ${className}` : ''}`,
  }, [topbar, scroll, footer]);
  if (skin === 'paper') root.setAttribute('data-dui-skin', 'paper');
  if (density === 'compact') root.setAttribute('data-dui-density', 'compact');
  if (dark) root.dataset.theme = 'dark';
  root.scrollPort = scroll;
  root.innerSlot = inner;
  return root;
}
