import { el } from './_dom.js';
import { createStatusIndicator } from './status-indicator.js';

export function createExecutionTrace({ steps = [] } = {}) {
  return el(
    'div',
    { className: 'dui-trace' },
    steps.map((step) => {
      let open = false;
      const hasDetail = Boolean(step.detail);
      const detail = hasDetail
        ? el('div', { className: 'dui-trace-detail', style: 'display:none' }, step.detail)
        : null;
      const rowBody = [
        el('span', { className: 'dui-trace-left' }, [
          createStatusIndicator({ state: step.state || 'idle', label: step.stateLabel }),
          el('span', { className: 'dui-trace-title' }, step.title),
        ]),
        step.duration ? el('span', { className: 'dui-meta-num' }, step.duration) : null,
      ];
      const header = hasDetail
        ? el(
            'button',
            {
              type: 'button',
              className: 'dui-trace-trigger',
              'aria-expanded': 'false',
              onClick: () => {
                open = !open;
                detail.style.display = open ? 'block' : 'none';
                header.setAttribute('aria-expanded', open ? 'true' : 'false');
              },
            },
            rowBody,
          )
        : el('div', { className: 'dui-trace-trigger dui-trace-trigger--static' }, rowBody);
      return el('div', { className: 'dui-trace-step' }, [header, detail]);
    }),
  );
}
