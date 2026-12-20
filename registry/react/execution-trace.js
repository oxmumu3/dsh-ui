/**
 * Host-React ExecutionTrace primitive (collapsible agent/tool step timeline, tabular durations).
 */
const DEFAULT_LABELS = {
  running: '进行中',
  wait: '待确认',
  done: '已完成',
  error: '需处理',
  idle: '静息',
};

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
        const hasDetail = Boolean(step.detail);
        const isOpen = hasDetail && openIds.has(key);
        const normalized = DEFAULT_LABELS[step.state] ? step.state : 'idle';
        const stateText = step.stateLabel || DEFAULT_LABELS[normalized];
        const left = h(
          'span',
          { className: 'dui-trace-left' },
          h(
            'span',
            { className: 'dui-status', 'data-state': normalized },
            h('span', { className: 'dui-status-dot', 'aria-hidden': 'true' }),
            h('span', null, stateText),
          ),
          h('span', { className: 'dui-trace-title' }, step.title),
        );
        const duration = step.duration ? h('span', { className: 'dui-meta-num' }, step.duration) : null;
        return h(
          'div',
          { key, className: 'dui-trace-step' },
          hasDetail
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dui-trace-trigger',
                  'aria-expanded': isOpen ? 'true' : 'false',
                  onClick: () => toggle(key),
                },
                left,
                duration,
              )
            : h('div', { className: 'dui-trace-trigger dui-trace-trigger--static' }, left, duration),
          isOpen ? h('div', { className: 'dui-trace-detail' }, step.detail) : null,
        );
      }),
    );
  };
}
