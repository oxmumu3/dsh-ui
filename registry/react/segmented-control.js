/**
 * Host-React SegmentedControl primitive (replaces horizontal button walls; roving arrow keys).
 */
export function createSegmentedControl(React) {
  const h = React.createElement;
  return function SegmentedControl({ options = [], value, ariaLabel = '选项切换', onChange }) {
    const matchedIdx = options.findIndex((opt) => opt.value === value);
    const focusableIdx = matchedIdx >= 0 ? matchedIdx : 0;

    const handleKeyDown = (idx, e) => {
      if (!options.length) return;
      let next = idx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % options.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + options.length) % options.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = options.length - 1;
      else return;
      e.preventDefault();
      e.currentTarget.parentElement?.children?.[next]?.focus();
      if (typeof onChange === 'function') onChange(options[next].value);
    };

    return h(
      'div',
      { className: 'dui-seg', role: 'radiogroup', 'aria-label': ariaLabel },
      options.map((opt, idx) => {
        const active = opt.value === value;
        return h(
          'button',
          {
            key: String(opt.value),
            type: 'button',
            role: 'radio',
            className: 'dui-seg-item',
            'aria-checked': active ? 'true' : 'false',
            tabIndex: idx === focusableIdx ? 0 : -1,
            onClick: () => typeof onChange === 'function' && onChange(opt.value),
            onKeyDown: (e) => handleKeyDown(idx, e),
          },
          opt.label,
        );
      }),
    );
  };
}
