import { el } from './_dom.js';

export function createSegmentedControl({ options = [], value, ariaLabel = '选项切换', onChange } = {}) {
  const buttons = [];
  const matchedIdx = options.findIndex((opt) => opt.value === value);
  const focusableIdx = matchedIdx >= 0 ? matchedIdx : 0;
  const root = el(
    'div',
    { className: 'dui-seg', role: 'radiogroup', 'aria-label': ariaLabel },
    options.map((opt, idx) => {
      const active = opt.value === value;
      const btn = el(
        'button',
        {
          type: 'button',
          role: 'radio',
          className: 'dui-seg-item',
          'aria-checked': active ? 'true' : 'false',
          tabindex: idx === focusableIdx ? '0' : '-1',
          onClick: () => {
            buttons.forEach((b, i) => {
              const sel = i === idx;
              b.setAttribute('aria-checked', sel ? 'true' : 'false');
              b.tabIndex = sel ? 0 : -1;
            });
            if (typeof onChange === 'function') onChange(opt.value);
          },
          onKeydown: (e) => {
            if (!options.length) return;
            let next = idx;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % options.length;
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + options.length) % options.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = options.length - 1;
            else return;
            e.preventDefault();
            const wasConnected = root.isConnected;
            const nextBtn = buttons[next];
            nextBtn?.click();
            if (nextBtn && (!wasConnected || nextBtn.isConnected)) nextBtn.focus();
          },
        },
        opt.label,
      );
      buttons.push(btn);
      return btn;
    }),
  );
  return root;
}
