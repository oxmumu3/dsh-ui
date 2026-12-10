export const name = '@local/dsh-rightbar-inspector';

export function apply(ctx) {
  ctx.effect(() => () => {}, 'rightbar-inspector-init');
}
