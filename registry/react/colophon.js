/**
 * Host-React Colophon primitive (quiet plugin version & repo footer).
 */
export function createColophon(React) {
  const h = React.createElement;
  return function Colophon({ name, version = '1.0.0', links = [] }) {
    return h(
      'footer',
      { className: 'dui-colophon' },
      h('span', { className: 'dui-meta-num' }, `${name} v${version}`),
      links.length
        ? h(
            'nav',
            { className: 'dui-colophon-links', 'aria-label': name },
            links.map((item, i) =>
              h(
                'a',
                {
                  key: item.href || i,
                  className: 'dui-link',
                  href: item.href,
                  target: '_blank',
                  rel: 'noreferrer',
                },
                item.label
              )
            )
          )
        : null
    );
  };
}
