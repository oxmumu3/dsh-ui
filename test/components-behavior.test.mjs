import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import * as dom from '../registry/dom/index.js';
import { createDshUiReact } from '../registry/react/index.js';
import { createInspector, demoAdapter, sample } from '../tasks/inspector/model.js';
import { mountInspector } from '../tasks/inspector/view.js';

const { window } = new JSDOM();
Object.assign(globalThis, { window, document: window.document, Node: window.Node });
after(async () => {
  await new Promise((resolve) => setImmediate(resolve));
  window.close();
  for (const key of ['window', 'document', 'Node']) delete globalThis[key];
});

function setup() {
  const root = document.createElement('main');
  document.body.replaceChildren(root);
  return root;
}

function mount(t, flavor, name, props) {
  const root = setup();
  const ui = createDshUiReact(React);
  const { action, ...rest } = props;
  if (flavor === 'react') {
    const tree = createRoot(root);
    flushSync(() =>
      tree.render(
        React.createElement(ui[name], { ...rest, action: action && React.createElement(ui.Button, action) }),
      ),
    );
    t.after(() => tree.unmount());
  } else {
    root.append(dom['create' + name]({ ...rest, action: action && dom.createButton(action) }));
  }
  return root;
}

function keydown(node, key) {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  node.dispatchEvent(event);
  return event;
}

for (const flavor of ['dom', 'react']) {
  test(flavor + ' row actions do not also open the row', (t) => {
    const calls = [];
    const props = { label: '删除', onClick: () => calls.push('delete') };
    const root = mount(t, flavor, 'ListRow', {
      title: '打开',
      onClick: () => calls.push('open'),
      action: props,
    });
    const action = root.querySelector('.dui-row-aside button');
    action.click();
    assert.deepEqual(calls, ['delete']);
    for (const key of ['Enter', ' ']) {
      assert.equal(keydown(action, key).defaultPrevented, false);
    }
    assert.equal(action.parentElement.closest('button,[role=button]'), null);
    root.querySelector('.dui-row-title').click();
    assert.deepEqual(calls, ['delete', 'open']);
  });

  test(flavor + ' row keyboard activation works with and without a trailing action', (t) => {
    let count = 0;
    const root = mount(t, flavor, 'ListRow', {
      title: '打开',
      onClick: () => count++,
      action: { label: '移除' },
    });
    const main = root.querySelector('.dui-row-main');
    assert.equal(main.getAttribute('role'), 'button');
    assert.equal(main.tabIndex, 0);
    for (const key of ['Enter', ' ']) {
      assert.equal(keydown(main, key).defaultPrevented, true);
    }
    assert.equal(count, 2);
    const plain = mount(t, flavor, 'ListRow', { title: '打开', onClick: () => count++ });
    keydown(plain.querySelector('.dui-row'), 'Enter');
    assert.equal(count, 3);
  });

  for (const name of ['ActionCard', 'ApprovalBanner']) {
    test(flavor + ' ' + name + ' only describes the scope provided by its caller', (t) => {
      const scope = '对所有工作区的后续任务生效';
      const root = mount(t, flavor, name, { title: '调整全局策略', scope, onConfirm() {}, onApprove() {} });
      assert.match(root.textContent, /对所有工作区的后续任务生效/);
      assert.doesNotMatch(root.textContent, /仅本轮|不改全局策略|不自动放开/);
    });
    test(flavor + ' ' + name + ' avoids promises when scope is missing', (t) => {
      const root = mount(t, flavor, name, { title: '应用设置', onConfirm() {}, onApprove() {} });
      assert.doesNotMatch(root.textContent, /仅本轮|不改全局策略|不自动放开/);
    });
  }
}

test('inspector keeps focus on the selected filter across rerenders', () => {
  const root = setup();
  const store = createInspector(demoAdapter(), { preview: true });
  mountInspector(root, store);
  root.querySelector('[role=radio]').focus();
  for (const [key, expected] of [
    ['ArrowRight', '异常'],
    ['ArrowRight', '全部'],
    ['End', '异常'],
    ['Home', '全部'],
  ]) {
    keydown(document.activeElement, key);
    assert.equal(document.activeElement.textContent, expected);
    assert.equal(document.activeElement.tabIndex, 0);
    assert.equal(document.activeElement.getAttribute('aria-checked'), 'true');
  }
});

test('lost receipts keep the affected rule visible without presenting stale values as current', async () => {
  const root = setup();
  const store = createInspector(demoAdapter({ delay: 0, fault: () => 'lost' }), { preview: true });
  mountInspector(root, store);
  store.filter('error');
  await store.apply();
  assert.equal(root.querySelectorAll('[data-item]').length, 1);
  assert.equal(root.querySelector('[data-item] .dui-status').dataset.state, 'wait');
  assert.doesNotMatch(root.textContent, /冲突|当前值|两条规则都在改保存目录|应用 1 项变更/);
  assert.equal(root.querySelector('.dui-btn--primary').textContent, '核对结果');
  assert.match(root.textContent, /workspace\/archive\/snapshots/);
  await store.lookup();
  assert.match(root.textContent, /变更已生效/);
  assert.doesNotMatch(root.textContent, /重新检查|应用 1 项变更/);
  assert.equal(root.querySelectorAll('.dui-btn').length, 1);
  assert.equal(root.querySelector('.dui-btn').textContent, '再次检查');
  store.filter('error');
  assert.match(root.textContent, /没有异常规则/);
  assert.equal(root.querySelector('.dui-btn').textContent, '再次检查');
  await store.check();
  assert.equal(store.get().phase, 'done');
});

test('when a read-only fallback exists, only a matching receipt can resolve an unknown write', async () => {
  const root = setup();
  let writes = 0;
  let receipt = null;
  const store = createInspector(
    {
      async apply() {
        writes++;
        throw Error('response lost');
      },
      async inspect() {
        return receipt;
      },
    },
    { preview: true, uid: () => 'op1' },
  );
  mountInspector(root, store);
  await store.apply();
  assert.equal(store.canLookup, true);
  for (const stale of [
    null,
    { id: 'op2', status: 'applied', value: sample.after },
    { id: 'op1', status: 'applied', value: sample.before },
  ]) {
    receipt = stale;
    await store.lookup();
    assert.equal(store.get().phase, 'unknown');
    await store.apply();
  }
  receipt = { id: 'op1', status: 'applied', value: sample.after };
  await store.lookup();
  assert.equal(store.get().phase, 'done');
  assert.equal(writes, 1);
});

test('without a read API the inspector offers manual verification with the operation ID', async () => {
  const root = setup();
  const store = createInspector(
    {
      async apply() {
        throw Error('lost');
      },
    },
    { preview: true, uid: () => 'op1' },
  );
  mountInspector(root, store, 'actionCards');
  await store.apply();
  assert.match(root.textContent, /手动核对/);
  assert.match(root.textContent, /op1/);
  assert.equal(root.querySelector('button'), null);
});

test('inspection cannot declare a malformed receipt applied or offer to write over it', async () => {
  for (const id of [undefined, '', '  ']) {
    const store = createInspector({
      async inspect() {
        return { id, status: 'applied', value: sample.after };
      },
    });
    await store.check();
    assert.equal(store.get().phase, 'failed');
  }
});

test('conflict stays actionable without duplicating the reload command or showing an outdated diff', async () => {
  const root = setup();
  const store = createInspector(demoAdapter({ delay: 0, fault: () => 'conflict' }), { preview: true });
  mountInspector(root, store);
  await store.apply();
  assert.equal(root.querySelectorAll('.dui-btn').length, 1);
  assert.equal(root.querySelector('.dui-btn').textContent, '重新读取');
  assert.doesNotMatch(root.textContent, /workspace\/snapshots|应用 1 项变更/);
});

test('failed read-only recovery preserves the original operation and prevents another write', async () => {
  const root = setup();
  const store = createInspector(
    {
      async apply() {
        throw Error('lost');
      },
      async inspect() {
        throw Error('offline');
      },
    },
    { preview: true, uid: () => 'op1' },
  );
  mountInspector(root, store);
  await store.apply();
  const checking = store.lookup();
  assert.equal(store.get().phase, 'verifying');
  assert.equal(root.querySelector('[data-item] .dui-status').dataset.state, 'running');
  await checking;
  assert.equal(store.get().phase, 'unknown');
  assert.equal(store.get().id, 'op1');
  assert.match(root.textContent, /核对结果/);
  assert.doesNotMatch(root.textContent, /应用 1 项变更/);
});
