/**
 * DSH Rightbar Session Inspector Starter (300–480px split pane @container ready)
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-rightbar-inspector',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    function InspectorPane() {
      const [filter, setFilter] = React.useState('all');
      const items = [
        { id: 's1', state: 'done', title: '解析工作区契约', detail: '3 条上下文约束已生效', duration: '42 ms' },
        { id: 's2', state: 'running', title: '同步状态投影', detail: '读取当前会话工具输出', duration: '118 ms' },
      ];
      const shown = filter === 'all' ? items : items.filter((it) => it.state === filter);

      return h(
        'div',
        { className: 'dui-root dui-panel' },
        h(
          'div',
          { className: 'dui-panel-scroll' },
          h(
            'div',
            { className: 'dui-section' },
            h(
              'div',
              { className: 'dui-section-head' },
              h('h2', { className: 'dui-section-title' }, '执行检查'),
              h(
                'div',
                { className: 'dui-seg', role: 'radiogroup', 'aria-label': '状态筛选' },
                [
                  { value: 'all', label: '全部' },
                  { value: 'running', label: '进行中' },
                ].map((opt) =>
                  h(
                    'button',
                    {
                      key: opt.value,
                      type: 'button',
                      role: 'radio',
                      className: 'dui-seg-item',
                      'aria-checked': filter === opt.value ? 'true' : 'false',
                      onClick: () => setFilter(opt.value),
                    },
                    opt.label
                  )
                )
              )
            ),
            h(
              'div',
              { className: 'dui-trace' },
              shown.map((step) =>
                h(
                  'div',
                  { key: step.id, className: 'dui-trace-step' },
                  h(
                    'div',
                    { className: 'dui-trace-trigger' },
                    h(
                      'span',
                      { className: 'dui-trace-left' },
                      h(
                        'span',
                        { className: 'dui-status', 'data-state': step.state },
                        h('span', { className: 'dui-status-dot', 'aria-hidden': 'true' }),
                        h('span', null, step.state === 'done' ? '完成' : '运行')
                      ),
                      h('span', { className: 'dui-trace-title' }, step.title)
                    ),
                    h('span', { className: 'dui-meta-num' }, step.duration)
                  )
                )
              )
            )
          )
        )
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.right.pane.tab', () =>
          ctx.slots.register(
            { name: 'sidebar.right.pane.tab', id: 'rightbar-inspector', key: 'rightbar-inspector' },
            InspectorPane
          )
        );
      },
    };
  },
});
