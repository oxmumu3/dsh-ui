/* Bare Creator Mode JS output without dsh-ui / QUICK-UI.md */
window.__ModuleLoader__.load({
  id: '@example/rule-checker-before',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    function RawView() {
      return h(
        'div',
        { className: 'raw-root' },
        h('div', { className: 'raw-eyebrow' }, 'WORKSPACE INSPECTOR · LIVE TELEMETRY'),
        h('h2', { style: { margin: '4px 0', color: '#0f172a' } }, '工作区规则与快照检查器'),
        h(
          'div',
          { className: 'raw-badge-row' },
          h('span', { className: 'raw-badge' }, 'AI-NATIVE'),
          h('span', { className: 'raw-badge' }, 'ZERO-FRICTION'),
          h('span', { className: 'raw-badge' }, 'REAL-TIME')
        ),
        h(
          'div',
          { className: 'raw-card' },
          h('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            h('strong', null, '校验条目（默认浅色写死 + 窗口 @media）'),
            h('span', null, h('span', { className: 'raw-dot' }), ' LIVE')
          ),
          h(
            'div',
            { className: 'raw-btn-wall' },
            ['全部', '运行中', '待确认', '异常'].map((t) =>
              h('button', { key: t, type: 'button', className: 'raw-btn' }, t)
            )
          )
        )
      );
    }
    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', id: 'raw-checker' }, RawView));
      },
    };
  },
});
