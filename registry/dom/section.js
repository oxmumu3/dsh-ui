import { el } from './_dom.js';

export function createDivider({ className = '' } = {}) {
  return el('hr', { className: `dui-divider${className ? ` ${className}` : ''}` });
}

export function createSection({ title = '', description = '', action = null, divider = false, children = [] } = {}) {
  return el('section', { className: 'dui-section' }, [
    divider ? createDivider() : null,
    title || action
      ? el('div', { className: 'dui-section-head' }, [
          title ? el('h2', { className: 'dui-section-title' }, title) : el('span'),
          action,
        ])
      : null,
    description ? el('p', { className: 'dui-section-desc' }, description) : null,
    children,
  ]);
}
