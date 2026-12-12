/**
 * Host-React Tabs primitive (ARIA tablist with Left/Right/Home/End keyboard navigation).
 */
export function createTabs(React) {
  const h = React.createElement;
  return function Tabs({ items = [], activeId, ariaLabel = '视图切换', onChange }) {
    const handleKeyDown = (idx, e) => {
      if (!items.length) return;
      let next = idx;
      if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = items.length - 1;
      else return;
      e.preventDefault();
      e.currentTarget.parentElement.children[next]?.focus();
      if (typeof onChange === 'function') onChange(items[next].id);
    };

    return h(
      'div',
      { className: 'dui-tabs', role: 'tablist', 'aria-label': ariaLabel },
      items.map((item, idx) => {
        const selected = item.id === activeId;
        return h(
          'button',
          {
            key: String(item.id),
            type: 'button',
            role: 'tab',
            className: 'dui-tab',
            'aria-selected': selected ? 'true' : 'false',
            tabIndex: selected ? 0 : -1,
            onClick: () => typeof onChange === 'function' && onChange(item.id),
            onKeyDown: (e) => handleKeyDown(idx, e),
          },
          item.label
        );
      })
    );
  };
}
