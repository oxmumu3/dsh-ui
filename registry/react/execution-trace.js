/**
 * Host-React ExecutionTrace primitive (collapsible agent/tool step timeline, tabular durations).
 */
export function createExecutionTrace(React) {
  const h = React.createElement;
  return function ExecutionTrace({ steps = [] }) {
    const [openIds, setOpenIds] = React.useState(() => new Set());

    const toggle = (id) => {
      const next = new Set(openIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setOpenIds(next);
    };

    return h(
      'div',
      { className: 'dui-trace' },
      steps.map((step, i) => {
        const key = step.id || String(i);
        const isOpen = openIds.has(key);
        const state = step.state || 'idle';
        return h(
          'div',
          { key, className: 'dui-trace-step' },
          h(
            'button',
            {
              type: 'button',
              className: 'dui-trace-trigger',
              'aria-expanded': step.detail ? (isOpen ? 'true' : 'false') : undefined,
              onClick: () => step.detail && toggle(key),
            },
            h(
              'span',
              { className: 'dui-trace-left' },
              h(
                'span',
                { className: 'dui-status', 'data-state': state },
                h('span', { className: 'dui-status-dot', 'aria-hidden': 'true' }),
                h('span', null, step.stateLabel || state)
              ),
              h('span', { className: 'dui-trace-title' }, step.title)
            ),
            step.duration ? h('span', { className: 'dui-meta-num' }, step.duration) : null
          ),
          step.detail && isOpen ? h('div', { className: 'dui-trace-detail' }, step.detail) : null
        );
      })
    );
  };
}
