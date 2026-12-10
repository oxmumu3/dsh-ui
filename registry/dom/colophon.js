import { el } from './_dom.js';

export function createColophon({ name = 'Plugin', version = '1.0.0', links = [] } = {}) {
  return el('footer', { className: 'dui-colophon' }, [
    el('span', { className: 'dui-meta-num' }, `${name} v${version}`),
    links.length
      ? el(
          'nav',
          { className: 'dui-colophon-links', 'aria-label': name },
          links.map((item) =>
            el('a', { className: 'dui-link', href: item.href, target: '_blank', rel: 'noreferrer' }, item.label)
          )
        )
      : null,
  ]);
}
