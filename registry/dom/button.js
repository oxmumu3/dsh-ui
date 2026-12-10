import { el } from './_dom.js';

export function createButton({
  label = 'Button',
  variant = 'secondary',
  size = 'md',
  iconOnly = false,
  disabled = false,
  loading = false,
  passiveState = null,
  ariaLabel,
  onClick,
} = {}) {
  const isDisabled = Boolean(disabled || loading || passiveState);
  const cls = [
    'dui-btn',
    'dui-btn--base',
    `dui-btn--${variant}`,
    size === 'sm' ? 'dui-btn--sm' : '',
    iconOnly ? 'dui-btn--icon' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const text = passiveState || (loading ? '处理中…' : label);
  return el(
    'button',
    {
      type: 'button',
      className: cls,
      disabled: isDisabled,
      'aria-disabled': isDisabled ? 'true' : undefined,
      'aria-busy': loading ? 'true' : undefined,
      'aria-label': ariaLabel || (iconOnly && typeof label === 'string' ? label : undefined),
      onClick: isDisabled ? undefined : onClick,
    },
    text
  );
}
