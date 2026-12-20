// Development-only. Load the generated client unchanged, using an isolated browser page.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { installPreviewBridge } from './preview-bridge.js';

const root = createRoot(document.querySelector('#plugin'));
const mode = document.querySelector('#mode');
const count = document.querySelector('#writes');
const record = () => {
  if (count) count.textContent = String(Number(count.textContent || '0') + 1);
};
const render = (view, props = {}) => root.render(React.createElement(view, props));
const sampleKey = PLUGIN_ID + '.sample.v2';
const settings = SLOT === 'settings.section';
const card = SLOT === 'actionCards';
if (mode) {
  mode.textContent = card
    ? '仅模拟宿主记录确认。'
    : settings
      ? '仅保存本地偏好。'
      : '支持宿主存储与异常回执模拟。';
}

const bridge = installPreviewBridge(window, {
  autoLostKey: !card && !settings ? sampleKey : null,
  onWrite({ kind, key, value }) {
    if (!count) return;
    if (kind === 'store') {
      if (key.endsWith('.prefs')) {
        count.dataset.savedPreference = String(value);
      } else {
        try {
          const parsed = JSON.parse(value);
          if (parsed && typeof parsed === 'object' && 'value' in parsed) {
            count.dataset.directory = String(parsed.value);
          }
        } catch {
          /* Arbitrary domain payload */
        }
      }
      record();
    } else if (kind === 'rpc' || kind === 'handoff') {
      record();
    }
  },
});

window.__ModuleLoader__ = {
  load({ id, factory }) {
    if (id !== PLUGIN_ID) throw Error('Unexpected client id');
    const client = factory((name) => {
      if (name !== 'react') throw Error('Unexpected module: ' + name);
      return React;
    });
    client.apply({
      get(name) {
        return this[name];
      },
      effect: (run) => run(),
      context: bridge.context,
      hostStore: bridge.hostStore,
      storage: bridge.hostStore,
      hostRpc: bridge.hostRpc,
      uiWorkspace: bridge.uiWorkspace,
      slots: {
        inject: (name, register) => {
          if (name === SLOT) register();
        },
        register: (def, view) => {
          if (def.name === SLOT) render(view);
        },
      },
      sidebarRightTabs: { register() {} },
      actionCards: {
        register({ Body }) {
          if (!card) throw Error('Unexpected card');
          const persistedVerb = bridge.hostStore.get(PLUGIN_ID + '.actionCard.decision');
          render(Body, {
            proposal: { details: { target: 'workspace.rules.json' } },
            summary: '检查保存目录',
            ...(persistedVerb
              ? { decision: { phase: persistedVerb === 'review' ? 'reviewed' : 'dismissed' } }
              : {}),
            async act(verb) {
              if (bridge.getFault() === 'write-error') {
                const err = Error('Simulated host decision failure');
                err.effect = 'none';
                throw err;
              }
              if (!['review', 'dismiss'].includes(verb)) throw Error('Unexpected action');
              if (count) count.dataset.verb = verb;
              bridge.hostStore.set(PLUGIN_ID + '.actionCard.decision', verb);
              return {
                status: 'settled',
                decision: { phase: verb === 'review' ? 'reviewed' : 'dismissed' },
              };
            },
          });
        },
      },
    });
  },
};
