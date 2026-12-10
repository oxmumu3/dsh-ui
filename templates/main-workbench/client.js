/**
 * DSH Main-Content Workbench Starter (dsh-ui v1.0.0)
 * - Uses Host React via require('react') inside window.__ModuleLoader__
 * - Inherits --dsw-alias-* Light/Dark tokens automatically
 * - Uses @container split-pane layout & native <dialog>
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-workbench-starter',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    function WorkbenchView() {
      const [tab, setTab] = React.useState('overview');
      const [autoSync, setAutoSync] = React.useState(true);
      const [dialogOpen, setDialogOpen] = React.useState(false);

      return h(
        'div',
        { className: 'dui-root dui-panel dui-panel--host-clearance' },
        h(
          'header',
          { className: 'dui-topbar', 'data-window-drag': 'true' },
          h(
            'div',
            { className: 'dui-topbar-left' },
            h('span', { className: 'dui-topbar-brand' }, '工作台示例'),
            h(
              'div',
              { className: 'dui-tabs', role: 'tablist', 'aria-label': '视图切换' },
              [
                { id: 'overview', label: '概览' },
                { id: 'settings', label: '偏好设置' },
              ].map((t) =>
                h(
                  'button',
                  {
                    key: t.id,
                    type: 'button',
                    role: 'tab',
                    className: 'dui-tab',
                    'aria-selected': tab === t.id ? 'true' : 'false',
                    onClick: () => setTab(t.id),
                  },
                  t.label
                )
              )
            )
          ),
          h(
            'div',
            { className: 'dui-topbar-right' },
            h(
              'button',
              {
                type: 'button',
                className: 'dui-btn dui-btn--base dui-btn--primary dui-btn--sm',
                onClick: () => setDialogOpen(true),
              },
              '新建规则'
            )
          )
        ),
        h(
          'div',
          { className: 'dui-panel-scroll' },
          h(
            'div',
            { className: 'dui-panel-inner' },
            tab === 'overview'
              ? h(
                  'section',
                  { className: 'dui-section' },
                  h('h2', { className: 'dui-section-title' }, '近期任务'),
                  h(
                    'div',
                    { className: 'dui-list' },
                    h(
                      'div',
                      { className: 'dui-row' },
                      h(
                        'div',
                        { className: 'dui-row-main' },
                        h(
                          'span',
                          { className: 'dui-status', 'data-state': 'running' },
                          h('span', { className: 'dui-status-dot', 'aria-hidden': 'true' }),
                          h('span', null, '同步中')
                        ),
                        h(
                          'div',
                          { className: 'dui-row-copy' },
                          h('div', { className: 'dui-row-title' }, '检查本地目录快照'),
                          h('div', { className: 'dui-row-sub' }, '继承宿主浅/深色与 @container 左右分屏适配')
                        )
                      ),
                      h('span', { className: 'dui-meta-num' }, '120 ms')
                    )
                  )
                )
              : h(
                  'section',
                  { className: 'dui-card dui-card--flush' },
                  h(
                    'div',
                    { className: 'dui-settings-row' },
                    h(
                      'div',
                      { className: 'dui-settings-copy' },
                      h('span', { className: 'dui-settings-title' }, '自动同步变更'),
                      h('span', { className: 'dui-settings-desc' }, '开启后在会话结束时更新摘要')
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        role: 'switch',
                        className: 'dui-switch',
                        'aria-checked': autoSync ? 'true' : 'false',
                        'aria-label': '自动同步变更',
                        onClick: () => setAutoSync(!autoSync),
                      },
                      h('span', { className: 'dui-switch-thumb', 'aria-hidden': 'true' })
                    )
                  )
                )
          )
        ),
        dialogOpen
          ? h(
              'dialog',
              { className: 'dui-dialog', open: true, 'aria-modal': 'true', 'aria-label': '新建规则' },
              h(
                'div',
                { className: 'dui-dialog-head' },
                h('h3', { className: 'dui-dialog-title' }, '新建规则'),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
                    onClick: () => setDialogOpen(false),
                  },
                  '关闭'
                )
              ),
              h('div', { className: 'dui-dialog-body' }, '将按当前工作区配置写入本地 rules。'),
              h(
                'div',
                { className: 'dui-dialog-foot' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dui-btn dui-btn--base dui-btn--primary',
                    onClick: () => setDialogOpen(false),
                  },
                  '确认'
                )
              )
            )
          : null
      );
    }

    return {
      inject: ['slots', 'layout'],
      apply(ctx) {
        ctx.slots.inject('main', () =>
          ctx.slots.register({ name: 'main', id: 'workbench-starter', key: 'workbench-starter' }, WorkbenchView)
        );
      },
    };
  },
});
