/**
 * Host-React Button primitive (2-level specificity, circular icon mode, passiveState).
 */
export function createButton(React) {
  const h = React.createElement;
  return function Button({
    label,
    children,
    variant = 'secondary',
    size = 'md',
    iconOnly = false,
    disabled = false,
    loading = false,
    passiveState = null,
    type = 'button',
    ariaLabel,
    onClick,
  }) {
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
    const text = passiveState || (loading ? '处理中…' : children ?? label);
    return h(
      'button',
      {
        type,
        className: cls,
        disabled: isDisabled,
        'aria-disabled': isDisabled ? 'true' : undefined,
        'aria-busy': loading ? 'true' : undefined,
        'aria-label': ariaLabel || (iconOnly && typeof label === 'string' ? label : undefined),
        onClick: isDisabled ? undefined : onClick,
      },
      text
    );
  };
}
