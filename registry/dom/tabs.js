import { el } from './_dom.js';

export function createTabs({ items = [], activeId, ariaLabel = '视图切换', onChange } = {}) {
  const buttons = [];
  return el(
    'div',
    { className: 'dui-tabs', role: 'tablist', 'aria-label': ariaLabel },
    items.map((item, idx) => {
      const selected = item.id === activeId;
      const btn = el(
        'button',
        {
          type: 'button',
          role: 'tab',
          className: 'dui-tab',
          'aria-selected': selected ? 'true' : 'false',
          tabindex: selected ? '0' : '-1',
          onClick: () => {
            buttons.forEach((b, i) => {
              const sel = i === idx;
              b.setAttribute('aria-selected', sel ? 'true' : 'false');
              b.tabIndex = sel ? 0 : -1;
            });
            if (typeof onChange === 'function') onChange(item.id);
          },
          onKeydown: (e) => {
            let next = idx;
            if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
            else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = items.length - 1;
            else return;
            e.preventDefault();
            buttons[next]?.click();
            buttons[next]?.focus();
          },
        },
        item.label
      );
      buttons.push(btn);
      return btn;
    })
  );
}
