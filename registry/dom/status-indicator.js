import { el } from './_dom.js';

const DEFAULT_LABELS = {
  running: '进行中',
  wait: '待确认',
  done: '已完成',
  error: '需处理',
  idle: '静息',
};

export function createStatusIndicator({ state = 'idle', label } = {}) {
  const normalized = DEFAULT_LABELS[state] ? state : 'idle';
  return el('span', { className: 'dui-status', 'data-state': normalized }, [
    el('span', { className: 'dui-status-dot', 'aria-hidden': 'true' }),
    el('span', null, label || DEFAULT_LABELS[normalized]),
  ]);
}
