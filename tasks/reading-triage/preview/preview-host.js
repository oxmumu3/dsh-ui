// Development-only preview host shim for tasks/reading-triage using the shared preview-bridge.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { installPreviewBridge } from '../../../bin/preview-bridge.js';

const root = createRoot(document.querySelector('#plugin'));
const writesNode = document.querySelector('#writes');

const bridge = installPreviewBridge(window, {
  onWrite() {
    if (writesNode) {
      writesNode.textContent = String(Number(writesNode.textContent || '0') + 1);
    }
  },
});

window.__ModuleLoader__ = {
  load({ id, factory }) {
    if (id !== PLUGIN_ID) throw new Error('Unexpected client id: ' + id);
    const plugin = factory((mod) => {
      if (mod !== 'react') throw new Error('Unexpected module: ' + mod);
      return React;
    });
    plugin.apply({
      hostStore: bridge.hostStore,
      get: (name) => (name === 'hostStore' || name === 'storage' ? bridge.hostStore : undefined),
      effect: (fn) => fn(),
      sidebarRightTabs: { register() {} },
      slots: {
        inject: (slotName, register) => {
          if (slotName === SLOT) register();
        },
        register: (def, View) => {
          if (def.name === SLOT) root.render(React.createElement(View));
        },
      },
    });
  },
};
