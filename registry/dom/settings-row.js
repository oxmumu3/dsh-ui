import { el } from './_dom.js';

export function createSettingsRow({ title, description = '', control = null, htmlFor } = {}) {
  return el('div', { className: 'dui-settings-row' }, [
    el('div', { className: 'dui-settings-copy' }, [
      htmlFor
        ? el('label', { className: 'dui-settings-title', for: htmlFor }, title)
        : el('span', { className: 'dui-settings-title' }, title),
      description ? el('span', { className: 'dui-settings-desc' }, description) : null,
    ]),
    control ? el('div', { className: 'dui-settings-ctrl' }, control) : null,
  ]);
}
