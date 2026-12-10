/**
 * Host-React SettingsRow primitive (stacks cleanly at @container max-width: 420px).
 */
export function createSettingsRow(React) {
  const h = React.createElement;
  return function SettingsRow({ title, description = null, control = null, htmlFor }) {
    return h(
      'div',
      { className: 'dui-settings-row' },
      h(
        'div',
        { className: 'dui-settings-copy' },
        htmlFor
          ? h('label', { className: 'dui-settings-title', htmlFor }, title)
          : h('span', { className: 'dui-settings-title' }, title),
        description ? h('span', { className: 'dui-settings-desc' }, description) : null
      ),
      control ? h('div', { className: 'dui-settings-ctrl' }, control) : null
    );
  };
}
