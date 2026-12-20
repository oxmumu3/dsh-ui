// Assertions run against the consumer's built client, never against docs/playground.html.
export function templateCase(slot) {
  const primary = '#plugin .dui-btn--primary';
  const status = '#plugin [role=status]';
  const text = (selector, value) => ({ action: 'text', selector, value });
  const click = (selector) => ({ action: 'click', selector });
  const submittedOnce = text('#writes', '1');
  const noSubmit = { action: 'absent', selector: primary };
  const attr = (selector, name, value) => ({ action: 'attr', selector, name, value });
  const checked = (value) => ({ action: 'attr', selector: '[role=switch]', name: 'aria-checked', value });
  const cases = {
    actionCards: [
      text(primary, '确认已检查'),
      click(primary),
      text(status, '已记录确认'),
      attr('#writes', 'data-verb', 'review'),
      noSubmit,
      submittedOnce,
    ],
    'settings.section': [
      checked('false'),
      click('[role=switch]'),
      checked('true'),
      text(status, '偏好已保存'),
      attr('#writes', 'data-saved-preference', 'true'),
      submittedOnce,
    ],
  };
  const widths = {
    main: [320, 720, 1080],
    'sidebar.right.pane.tab': [300, 320, 400],
    actionCards: [320, 480],
    'settings.section': [320, 560],
  };
  return {
    html: 'preview.html',
    generatedClient: true,
    widths: widths[slot],
    steps: cases[slot] ?? [
      text(primary, '检查规则'),
      click(primary),
      click('#plugin [role=radio]:last-child'),
      {
        action: 'count',
        selector: '#plugin [data-item]',
        value: 1,
        inspect: ['.dui-compare-line code', primary],
      },
      attr('#plugin [data-item]', 'data-item', 'directory'),
      attr('#plugin [data-item]', 'aria-pressed', 'true'),
      text(primary, '应用 1 项变更'),
      click(primary),
      text(status, '暂时无法确认是否生效'),
      attr('#writes', 'data-directory', 'workspace/archive/snapshots'),
      text(primary, '核对结果'),
      submittedOnce,
      click(primary),
      text(status, '变更已生效'),
      text('#plugin .dui-compare-line code', 'workspace/archive/snapshots'),
      noSubmit,
      submittedOnce,
    ],
  };
}
