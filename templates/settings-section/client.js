/**
 * DSH Settings Section Starter
 * Renders flat SettingsRows with Switch, SegmentedControl, and masked secret display.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-settings-starter',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    function SettingsSectionView() {
      const [enabled, setEnabled] = React.useState(true);
      const [mode, setMode] = React.useState('balanced');
      const maskedToken = '已配置 (••••8f3a)';

      return h(
        'div',
        { className: 'dui-root' },
        h(
          'section',
          { className: 'dui-card dui-card--flush', 'aria-label': '扩展偏好' },
          h(
            'div',
            { className: 'dui-settings-row' },
            h(
              'div',
              { className: 'dui-settings-copy' },
              h('span', { className: 'dui-settings-title' }, '启用后台预检查'),
              h('span', { className: 'dui-settings-desc' }, '开启后在加载插件前核对令牌与宿主版本')
            ),
            h(
              'div',
              { className: 'dui-settings-ctrl' },
              h(
                'button',
                {
                  type: 'button',
                  role: 'switch',
                  className: 'dui-switch',
                  'aria-checked': enabled ? 'true' : 'false',
                  'aria-label': '启用后台预检查',
                  onClick: () => setEnabled(!enabled),
                },
                h('span', { className: 'dui-switch-thumb', 'aria-hidden': 'true' })
              )
            )
          ),
          h(
            'div',
            { className: 'dui-settings-row' },
            h(
              'div',
              { className: 'dui-settings-copy' },
              h('span', { className: 'dui-settings-title' }, '输出详细度'),
              h('span', { className: 'dui-settings-desc' }, '在列表行中控制附属摘要的展示密度')
            ),
            h(
              'div',
              { className: 'dui-settings-ctrl' },
              h(
                'div',
                { className: 'dui-seg', role: 'radiogroup', 'aria-label': '输出详细度' },
                [
                  { value: 'compact', label: '紧凑' },
                  { value: 'balanced', label: '平衡' },
                ].map((opt) =>
                  h(
                    'button',
                    {
                      key: opt.value,
                      type: 'button',
                      role: 'radio',
                      className: 'dui-seg-item',
                      'aria-checked': mode === opt.value ? 'true' : 'false',
                      onClick: () => setMode(opt.value),
                    },
                    opt.label
                  )
                )
              )
            )
          ),
          h(
            'div',
            { className: 'dui-settings-row' },
            h(
              'div',
              { className: 'dui-settings-copy' },
              h('span', { className: 'dui-settings-title' }, '服务令牌'),
              h('span', { className: 'dui-settings-desc' }, '明文只留在后台进程，前端仅展示脱敏末四位')
            ),
            h(
              'div',
              { className: 'dui-settings-ctrl' },
              h('span', { className: 'dui-meta-num' }, maskedToken)
            )
          )
        )
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            { name: 'settings.section', id: 'starter-settings', order: 60 },
            SettingsSectionView
          )
        );
      },
    };
  },
});
