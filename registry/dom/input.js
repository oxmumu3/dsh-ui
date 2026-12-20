import { el } from './_dom.js';

export function createInput({ label, hint, id, value = '', placeholder = '', disabled = false, type = 'text', onChange } = {}) {
  const input = el('input', {
    id,
    type,
    className: 'dui-input',
    value,
    placeholder,
    disabled,
    onInput: (e) => typeof onChange === 'function' && onChange(e.target.value, e),
  });
  return el('div', { className: 'dui-field' }, [
    label ? el('label', { className: 'dui-field-label', for: id }, label) : null,
    input,
    hint ? el('span', { className: 'dui-field-hint' }, hint) : null,
  ]);
}

export function createTextarea({ label, hint, id, value = '', placeholder = '', disabled = false, rows = 3, onChange } = {}) {
  const ta = el('textarea', {
    id,
    rows,
    className: 'dui-textarea',
    placeholder,
    disabled,
    onInput: (e) => typeof onChange === 'function' && onChange(e.target.value, e),
  });
  ta.value = value;
  return el('div', { className: 'dui-field' }, [
    label ? el('label', { className: 'dui-field-label', for: id }, label) : null,
    ta,
    hint ? el('span', { className: 'dui-field-hint' }, hint) : null,
  ]);
}

export function createSearchField({
  label,
  id,
  value = '',
  placeholder = '搜索…',
  shortcut = '⌘K',
  disabled = false,
  onChange,
  onClear,
} = {}) {
  const input = el('input', {
    id,
    type: 'search',
    className: 'dui-input',
    value,
    placeholder,
    disabled,
    onInput: (e) => {
      syncSuffix();
      if (typeof onChange === 'function') onChange(e.target.value, e);
    },
  });
  const suffix = el('div', { className: 'dui-input-suffix' });
  function syncSuffix() {
    suffix.innerHTML = '';
    if (input.value && !disabled) {
      suffix.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
            'aria-label': '清空搜索',
            onClick: () => {
              input.value = '';
              syncSuffix();
              if (onClear) onClear();
              else if (onChange) onChange('');
              input.focus();
            },
          },
          '清空',
        ),
      );
    } else if (shortcut) {
      suffix.appendChild(el('kbd', { className: 'dui-kbd' }, shortcut));
    }
  }
  syncSuffix();
  return el('div', { className: 'dui-field' }, [
    label ? el('label', { className: 'dui-field-label', for: id }, label) : null,
    el('div', { className: 'dui-input-wrap dui-input-wrap--has-suffix' }, [input, suffix]),
  ]);
}
