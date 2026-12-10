/**
 * Host-React Switch primitive (role="switch", aria-checked, explicit pill & circle corner-shape).
 */
export function createSwitch(React) {
  const h = React.createElement;
  return function Switch({ checked = false, disabled = false, ariaLabel, id, onChange }) {
    return h(
      'button',
      {
        id,
        type: 'button',
        role: 'switch',
        className: 'dui-switch',
        disabled,
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': ariaLabel,
        onClick: () => !disabled && typeof onChange === 'function' && onChange(!checked),
      },
      h('span', { className: 'dui-switch-thumb', 'aria-hidden': 'true' })
    );
  };
}
