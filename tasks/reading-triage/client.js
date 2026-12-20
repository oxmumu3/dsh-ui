import { createReadingTriage, readingAdapter } from './model.js';
import { mountReadingTriage } from './view.js';

// Build constants are replaced by prepare.mjs. No bundled React in the plugin client.
window.__ModuleLoader__.load({
  id: PLUGIN_ID,
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    return {
      inject: SLOT === 'sidebar.right.pane.tab' ? ['slots', 'sidebarRightTabs'] : ['slots'],
      apply(ctx) {
        ctx.effect(() => {
          const style = document.createElement('style');
          style.textContent = PLUGIN_CSS;
          document.head.append(style);
          return () => style.remove();
        });
        const optionalHostStore =
          typeof ctx?.get === 'function'
            ? ctx.get('hostStore') || ctx.get('storage')
            : ctx?.hostStore || ctx?.storage;
        const store = createReadingTriage(
          readingAdapter({
            store: optionalHostStore,
            key: PLUGIN_ID + '.reading.v1',
          }),
        );
        function Panel() {
          const ref = React.useRef(null);
          React.useEffect(() => mountReadingTriage(ref.current, store), []);
          return h(
            'div',
            { className: 'dui-root dui-host-panel' },
            h('small', null, '示例清单 · 按回车直接归档已读'),
            h('div', { ref }),
          );
        }
        const key = 'dui-reading-triage';
        if (SLOT === 'sidebar.right.pane.tab' && ctx.sidebarRightTabs) {
          const title = () => '阅读清单示例';
          ctx.effect(() =>
            ctx.sidebarRightTabs.register({
              id: key,
              kind: 'readingtriage',
              title,
              guide: [{ id: key, order: 65, title }],
            }),
          );
        }
        ctx.effect(() => ctx.slots.inject(SLOT, () => ctx.slots.register({ name: SLOT, key }, Panel)));
      },
    };
  },
});
