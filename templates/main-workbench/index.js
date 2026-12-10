export const name = '@local/dsh-workbench-starter';
export const inject = { optional: ['http'] };

export function apply(ctx) {
  ctx.effect(() => () => {}, 'workbench-starter-init');
}
