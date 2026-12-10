export const name = '@local/dsh-action-card-starter';

export function apply(ctx) {
  ctx.effect(() => () => {}, 'action-card-starter-init');
}
