import { el } from './_dom.js';

export function createSwitch({ checked = false, disabled = false, ariaLabel, id, onChange } = {}) {
  let state = Boolean(checked);
  const btn = el(
    'button',
    {
      id,
      type: 'button',
      role: 'switch',
      className: 'dui-switch',
      disabled,
      'aria-checked': state ? 'true' : 'false',
      'aria-label': ariaLabel,
      onClick: () => {
        if (btn.disabled) return;
        state = !state;
        btn.setAttribute('aria-checked', state ? 'true' : 'false');
        if (typeof onChange === 'function') onChange(state);
      },
    },
    el('span', { className: 'dui-switch-thumb', 'aria-hidden': 'true' }),
  );
  btn.setChecked = (next) => {
    state = Boolean(next);
    btn.setAttribute('aria-checked', state ? 'true' : 'false');
    return state;
  };
  btn.getChecked = () => state;
  return btn;
}
