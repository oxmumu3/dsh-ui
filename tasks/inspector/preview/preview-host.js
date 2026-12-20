// Development-only. Load the generated client unchanged, using an isolated browser page.
import React from 'react';
import { createRoot } from 'react-dom/client';

const root = createRoot(document.querySelector('#plugin'));
const mode = document.querySelector('#mode');
const count = document.querySelector('#writes');
const record = () => (count.textContent = String(Number(count.textContent) + 1));
const render = (view, props = {}) => root.render(React.createElement(view, props));
const key = PLUGIN_ID + '.sample.v2';
const settings = SLOT === 'settings.section';
const card = SLOT === 'actionCards';
mode.textContent = card
  ? '仅模拟宿主记录确认。'
  : settings
    ? '仅保存本地偏好。'
    : '首次写入后模拟回执丢失。';
// Isolate the sample from any previous preview run without touching other storage.
const sample = new Map();
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem(name) {
      if (name === key || name === key + '.prefs') return sample.get(name) ?? null;
      return null;
    },
    setItem(name, value) {
      if (name !== key && name !== key + '.prefs') throw Error('Only the sample store is supported');
      sample.set(name, String(value));
      if (name === key) count.dataset.directory = JSON.parse(sample.get(key)).value;
      else count.dataset.savedPreference = sample.get(key + '.prefs');
      record();
      if (name === key && count.textContent === '1') throw Error('Simulated lost receipt');
    },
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
      effect: (run) => run(),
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
          render(Body, {
            proposal: { details: { target: 'workspace.rules.json' } },
            summary: '检查保存目录',
            async act(verb) {
              count.dataset.verb = verb;
              record();
              if (!['review', 'dismiss'].includes(verb)) throw Error('Unexpected action');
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
