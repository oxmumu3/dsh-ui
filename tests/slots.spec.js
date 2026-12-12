import fs from 'node:fs';
import { it, expect, afterEach, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, cleanup } from '@testing-library/react';
import { SlotTestRuntime } from '@deepseek-ai/dsh-client-test-runtime';
import { ActionCardRegistry } from '@deepseek-ai/dsh-client-ui-action-cards/src/client/registry.ts';
import { SidebarRightTabRegistry } from '@deepseek-ai/dsh-client-ui-sidebar-right/src/client/tab-registry.ts';
import { apply as host } from '../templates/action-card/index.js';
import { createDshUiReact } from '../registry/react/index.js';
import { createTabs, createSegmentedControl } from '../registry/dom/index.js';

import { JSDOM } from 'jsdom';
vi.stubGlobal('localStorage', new JSDOM('', { url: 'https://fixture.invalid' }).window.localStorage);
function load(folder) {
  let plugin;
  const source = fs.readFileSync(folder + '/client.js', 'utf8');
  window.__ModuleLoader__ = {
    load({ factory }) {
      plugin = factory((name) => {
        expect(name).toBe('react');
        return React;
      });
    },
  };
  try {
    new Function(source)();
  } finally {
    delete window.__ModuleLoader__;
  }
  return plugin;
}
afterEach(() => {
  cleanup();
  localStorage.clear();
});
const cases = [
  ['main-workbench', 'main', 'keyed', 'root'],
  ['rightbar-inspector', 'sidebar.right.pane.tab', 'keyed', 'session'],
  ['settings-section', 'settings.section', 'list', 'root'],
];
for (const [folder, name, kind, scope] of cases)
  it('mount, operate, dispose and re-register ' + name, async () => {
    const bench = await SlotTestRuntime.create();
    let session;
    try {
      if (scope === 'session') {
        bench.ctx.provide('sidebarRightTabs', new SidebarRightTabRegistry(bench.ctx));
        const id = await bench.sessions.add({ id: 'case-1' });
        session = bench.sessions.retain(id);
      }
      await bench.declare({
        [name]: { kind, scope },
        ...(name === 'main' ? { 'sidebar.panellist': { kind: 'list', scope: 'root' } } : {}),
      });
      const styles = document.head.querySelectorAll('style').length;
      const plugin = load('templates/' + folder);
      const mount = await bench.mount(plugin);
      const view = bench.renderSlot(name, {}, kind === 'keyed' ? { entryKey: 'dui-inspect', session } : {});
      await bench.flush();
      const area = view.container;
      expect(area.textContent).toContain('工作区规则');
      expect(document.head.querySelectorAll('style').length).toBe(styles + 1);
      if (kind === 'keyed') {
        fireEvent.click(area.querySelector('button'));
        expect(area.textContent).toContain('检查中');
        await vi.waitFor(() => expect(area.textContent).toContain('应用 1 项变更'), { timeout: 2500 });
        fireEvent.click(area.querySelector('[role=radio]:last-child'));
        expect(area.querySelectorAll('[data-item]')).toHaveLength(1);
      } else {
        fireEvent.click(area.querySelector('[role=switch]'));
        expect(area.textContent).toContain('偏好已保存');
      }
      await mount.dispose();
      expect(area.textContent).not.toContain('工作区规则');
      expect(document.head.querySelectorAll('style').length).toBe(styles);
      await bench.mount(plugin);
      await bench.flush();
      expect(area.textContent).toContain('工作区规则');
    } finally {
      session?.release();
      await bench.dispose();
    }
  });
it('card uses Host proposal, invalid fallback, accepted decision and disposal', async () => {
  const bench = await SlotTestRuntime.create();
  try {
    const cards = new ActionCardRegistry(bench.ctx);
    bench.ctx.provide('actionCards', cards);
    const mounted = await bench.mount(load('templates/action-card'));
    const item = cards.source.getSnapshot().get('starter.review');
    expect(item.locale).toBe('@local/dsh-action-card-starter');
    const proposal = {
      action: 'starter.review',
      callId: 'call-a',
      details: { target: 'workspace.rules.json' },
    };
    const act = vi.fn(async () => undefined);
    const body = (props) => item.render({ summary: '检查文件', proposal, act, ...props }, () => {});
    const view = render(body({ proposal: {}, fallback: '未识别' }));
    expect(view.container.textContent).toBe('未识别');
    view.rerender(body({}));
    fireEvent.click(view.getByText('确认已检查'));
    await view.findByText(/未收到回执/);
    expect(act.mock.calls).toEqual([['review']]);
    view.rerender(body({ decision: { phase: 'replaced' } }));
    expect(view.queryByRole('button')).toBeNull();
    expect(view.container.textContent).toContain('已被新建议替代');
    await mounted.dispose();
    expect(cards.source.getSnapshot().size).toBe(0);
    let kind, skill;
    const record = vi.fn();
    host({
      effect: (fn) => fn(),
      actionCards: {
        register: (k) => {
          kind = k;
        },
        record,
      },
      skills: {
        register: (s) => {
          skill = s;
        },
      },
    });
    expect(kind.skill).toBe(skill.name);
    expect(kind.details.safeParse(proposal.details).success).toBe(true);
    expect(kind.details.safeParse({ target: 'other' }).success).toBe(false);
    const result = await kind.act({}, proposal, 'review');
    expect(record.mock.calls[0][1]).toEqual(result.decision);
  } finally {
    await bench.dispose();
  }
});
for (const family of ['Tabs', 'SegmentedControl'])
  for (const flavor of ['react', 'dom'])
    it(flavor + ' ' + family + ' roving focus', () => {
      const list = ['甲', '乙', '丙'].map((id) => ({ id, value: id, label: id }));
      const props = { items: list, options: list, activeId: '甲', value: '甲' };
      let container;
      if (flavor === 'react') {
        const View = createDshUiReact(React)[family];
        function Controlled() {
          const [v, onChange] = React.useState('甲');
          return React.createElement(View, { ...props, activeId: v, value: v, onChange });
        }
        container = render(React.createElement(Controlled)).container;
      } else {
        container = (family === 'Tabs' ? createTabs : createSegmentedControl)(props);
        document.body.append(container);
      }
      const buttons = container.querySelectorAll('button');
      buttons[0].focus();
      for (const [key, at] of [
        ['ArrowRight', 1],
        ['End', 2],
        ['Home', 0],
        ['ArrowLeft', 2],
      ]) {
        fireEvent.keyDown(document.activeElement, { key });
        expect(document.activeElement).toBe(buttons[at]);
        expect([...buttons].filter((b) => b.tabIndex === 0)).toEqual([buttons[at]]);
      }
      if (flavor === 'dom') container.remove();
    });
