export const name = '@local/dsh-settings-starter';

export function apply(ctx) {
  ctx.effect(() => () => {}, 'settings-starter-init');
}
