import { el } from './_dom.js';
import { createStatusIndicator } from './status-indicator.js';

export function createExecutionTrace({ steps = [] } = {}) {
  return el(
    'div',
    { className: 'dui-trace' },
    steps.map((step) => {
      let open = false;
      const detail = step.detail ? el('div', { className: 'dui-trace-detail', style: 'display:none' }, step.detail) : null;
      const trigger = el(
        'button',
        {
          type: 'button',
          className: 'dui-trace-trigger',
          'aria-expanded': detail ? 'false' : undefined,
          onClick: () => {
            if (!detail) return;
            open = !open;
            detail.style.display = open ? 'block' : 'none';
            trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
          },
        },
        [
          el('span', { className: 'dui-trace-left' }, [
            createStatusIndicator({ state: step.state || 'idle', label: step.stateLabel || step.state || 'idle' }),
            el('span', { className: 'dui-trace-title' }, step.title),
          ]),
          step.duration ? el('span', { className: 'dui-meta-num' }, step.duration) : null,
        ]
      );
      return el('div', { className: 'dui-trace-step' }, [trigger, detail]);
    })
  );
}
