import test from 'node:test';
import assert from 'node:assert/strict';
import { createDshUiReact } from '../registry/react/index.js';

function createMockReact() {
  return {
    createElement(type, props, ...children) {
      if (typeof type === 'function') {
        return type({ ...(props || {}), children: children.length === 1 ? children[0] : children });
      }
      return { type, props: props || {}, children };
    },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}];
    },
    useRef(initial) {
      return { current: initial };
    },
    useEffect() {},
  };
}

function collectNodes(tree, out = []) {
  if (!tree) return out;
  if (Array.isArray(tree)) {
    tree.forEach((t) => collectNodes(t, out));
    return out;
  }
  if (typeof tree === 'object' && tree.type) {
    out.push(tree);
    collectNodes(tree.children, out);
  }
  return out;
}

test('createDshUiReact exposes and renders all 20 primitive families without duplicate React', () => {
  const mockReact = createMockReact();
  const ui = createDshUiReact(mockReact);

  const expectedExports = [
    'PanelShell', 'Topbar', 'Section', 'Divider', 'Colophon', 'Button',
    'SegmentedControl', 'Tabs', 'Switch', 'Input', 'Textarea', 'SearchField',
    'SettingsRow', 'Card', 'List', 'ListRow', 'StatusIndicator', 'Dialog',
    'Toast', 'EmptyState', 'Skeleton', 'ActionCard', 'ExecutionTrace',
    'ApprovalBanner', 'CodeSnippet', 'KeyValueList', 'Tooltip', 'Kbd',
  ];
  for (const name of expectedExports) {
    assert.equal(typeof ui[name], 'function', `Missing React export ${name}`);
  }

  const page = ui.PanelShell({
    skin: 'paper',
    density: 'compact',
    topbar: ui.Topbar({
      brand: 'TestPlugin',
      tabs: ui.Tabs({ items: [{ id: 'a', label: 'Tab A' }, { id: 'b', label: 'Tab B' }], activeId: 'a' }),
      right: ui.Button({ label: 'Action', variant: 'primary' }),
    }),
    children: [
      ui.Section({ title: 'Queue', description: 'Live tasks' }),
      ui.Divider({}),
      ui.SegmentedControl({ options: [{ value: '1', label: 'One' }], value: '1' }),
      ui.SettingsRow({ title: 'Auto', control: ui.Switch({ checked: true, ariaLabel: 'Auto' }) }),
      ui.Input({ label: 'Name', id: 'n' }),
      ui.Textarea({ label: 'Notes', id: 'nt' }),
      ui.SearchField({ id: 'sf', value: '' }),
      ui.Card({ title: 'Card', meta: '12 ms', children: ui.StatusIndicator({ state: 'running', label: 'Running' }) }),
      ui.List({ children: [ui.ListRow({ title: 'Row 1', subtitle: 'Sub', meta: '9 ms' })] }),
      ui.Dialog({ open: false, title: 'Confirm', children: 'Sure?' }),
      ui.Toast({ message: 'Saved', onUndo: () => {} }),
      ui.EmptyState({ title: 'Empty', description: 'None', actionLabel: 'Reset', onAction: () => {} }),
      ui.Skeleton({}),
      ui.ActionCard({ title: 'Apply', summary: 'Fix contrast', onConfirm: () => {} }),
      ui.ExecutionTrace({ steps: [{ id: 's1', state: 'done', title: 'Step 1', duration: '5 ms', detail: 'OK' }] }),
      ui.ApprovalBanner({ title: 'Write', scope: './cfg.json', onApprove: () => {} }),
      ui.CodeSnippet({ language: 'js', code: 'const x = 1;' }),
      ui.KeyValueList({ items: [{ key: 'Secret', value: ui.maskSecret('abcd1234') }] }),
      ui.Tooltip({ text: 'Cmd+K', children: ui.Kbd({ children: '⌘K' }) }),
      ui.Colophon({ name: 'TestPlugin', version: '1.0.0' }),
    ],
  });

  const nodes = collectNodes(page);
  assert.ok(nodes.some((n) => n.props?.role === 'switch' && n.props['aria-checked'] === 'true'));
  assert.ok(nodes.some((n) => n.props?.role === 'tablist'));
  assert.ok(nodes.some((n) => n.props?.className?.includes('dui-panel')));
  assert.equal(ui.maskSecret('sk-test-9876'), '已配置 (••••9876)');
  assert.equal(ui.countGraphemeUnits('中文AB'), 6);
});
