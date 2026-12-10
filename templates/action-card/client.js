/**
 * DSH Conversation Turn-Tail ActionCard Starter
 * Registers a clean decision card body via ctx.actionCards.register.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-action-card-starter',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    function StarterActionBody({ card, summary, fallback, act, decision }) {
      const target = card && card.details && card.details.target;
      if (!target) return fallback;

      return h(
        'div',
        { className: 'dui-root dui-action-card' },
        h(
          'div',
          { className: 'dui-action-card-head' },
          h('h3', { className: 'dui-action-card-title' }, card.title || '确认动作'),
          decision ? h('span', { className: 'dui-action-card-decision' }, String(decision)) : null
        ),
        summary ? h('div', { className: 'dui-action-card-summary' }, summary) : null,
        h('div', { className: 'dui-approval-scope' }, String(target)),
        !decision
          ? h(
              'div',
              { className: 'dui-action-card-actions' },
              h('span', { className: 'dui-meta-num' }, '仅执行当前条目'),
              h(
                'div',
                { className: 'dui-action-card-btns' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dui-btn dui-btn--base dui-btn--ghost',
                    onClick: () => act('dismiss'),
                  },
                  '暂不需要'
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dui-btn dui-btn--base dui-btn--primary',
                    onClick: () => act('apply', { target }),
                  },
                  '执行建议'
                )
              )
            )
          : null
      );
    }

    return {
      inject: ['actionCards'],
      apply(ctx) {
        const dispose = ctx.actionCards.register({
          action: 'starter.apply',
          Body: StarterActionBody,
        });
        ctx.effect(() => dispose, 'action-card-starter-body');
      },
    };
  },
});
