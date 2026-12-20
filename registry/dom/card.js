import { el } from './_dom.js';

export function createCard({
  title = '',
  meta = '',
  flush = false,
  body = null,
  children = null,
  footer = null,
  className = '',
} = {}) {
  const content = body !== null && body !== undefined ? body : children;
  return el('section', { className: `dui-card${flush ? ' dui-card--flush' : ''}${className ? ` ${className}` : ''}` }, [
    title || meta
      ? el('div', { className: 'dui-card-head' }, [
          title ? el('h3', { className: 'dui-card-title' }, title) : el('span'),
          meta ? el('span', { className: 'dui-card-meta' }, meta) : null,
        ])
      : null,
    content ? el('div', { className: 'dui-card-body' }, content) : null,
    footer ? el('div', { className: 'dui-card-foot' }, footer) : null,
  ]);
}
