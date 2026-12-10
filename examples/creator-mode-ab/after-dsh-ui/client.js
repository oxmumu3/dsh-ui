/* Same feature built with dsh-ui rules: Host React, --dsw-alias-*, @container, corner-shape: round */
window.__ModuleLoader__.load({
  id: '@example/rule-checker-after',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    function CheckerView() {
      const [filter, setFilter] = React.useState('all');
      const items = [
        { id: '1', label: '已完成', name: '核对工作区 rules 契约', meta: '38 ms', ok: true },
        { id: '2', label: '待确认', name: '更新本地规则快照', meta: '1 项待确认', ok: false },
      ];
      return h(
        'div',
        { className: 'rsc-root' },
        h(
          'div',
          { className: 'rsc-head' },
          h('h2', { className: 'rsc-title' }, '工作区规则与快照检查器'),
          h(
            'button',
            { type: 'button', className: 'rsc-btn rsc-btn--base' },
            '立即巡检'
          )
        ),
        h(
          'div',
          { className: 'rsc-seg', role: 'radiogroup', 'aria-label': '筛选状态' },
          [
            ['all', '全部'],
            ['run', '运行中'],
            ['wait', '待确认'],
            ['err', '异常'],
          ].map(([v, label]) =>
            h(
              'button',
              {
                key: v,
                type: 'button',
                role: 'radio',
                className: 'rsc-seg-item',
                'aria-checked': filter === v ? 'true' : 'false',
                onClick: () => setFilter(v),
              },
              label
            )
          )
        ),
        h(
          'div',
          { className: 'rsc-list' },
          items.map((it) =>
            h(
              'div',
              { key: it.id, className: 'rsc-row' },
              h(
                'span',
                { className: 'rsc-status' },
                h('span', { className: `rsc-dot${it.ok ? '' : ' rsc-dot--wait'}`, 'aria-hidden': 'true' }),
                h('span', null, it.label)
              ),
              h('span', { style: { flex: 1 } }, it.name),
              h('span', { className: 'rsc-meta' }, it.meta)
            )
          )
        )
      );
    }
    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', id: 'rsc-checker' }, CheckerView));
      },
    };
  },
});
