/**
 * Host-React StatusIndicator primitive (5 states, mandatory text label, circular corner-shape: round).
 */
export function createStatusIndicator(React) {
  const h = React.createElement;
  const DEFAULT_LABELS = {
    running: '进行中',
    wait: '待确认',
    done: '已完成',
    error: '需处理',
    idle: '静息',
  };
  return function StatusIndicator({ state = 'idle', label }) {
    const normalized = DEFAULT_LABELS[state] ? state : 'idle';
    const text = label || DEFAULT_LABELS[normalized];
    return h(
      'span',
      { className: 'dui-status', 'data-state': normalized },
      h('span', { className: 'dui-status-dot', 'aria-hidden': 'true' }),
      h('span', null, text)
    );
  };
}
