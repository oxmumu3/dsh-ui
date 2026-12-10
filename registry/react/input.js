/**
 * Host-React Input, Textarea & SearchField primitives.
 */
export function createInputs(React) {
  const h = React.createElement;
  function Input({ label, hint, id, value = '', placeholder = '', disabled = false, type = 'text', onChange }) {
    return h(
      'div',
      { className: 'dui-field' },
      label ? h('label', { className: 'dui-field-label', htmlFor: id }, label) : null,
      h('input', {
        id,
        type,
        className: 'dui-input',
        value,
        placeholder,
        disabled,
        onChange: (e) => typeof onChange === 'function' && onChange(e.target.value, e),
      }),
      hint ? h('span', { className: 'dui-field-hint' }, hint) : null
    );
  }

  function Textarea({ label, hint, id, value = '', placeholder = '', disabled = false, rows = 3, onChange }) {
    return h(
      'div',
      { className: 'dui-field' },
      label ? h('label', { className: 'dui-field-label', htmlFor: id }, label) : null,
      h('textarea', {
        id,
        rows,
        className: 'dui-textarea',
        value,
        placeholder,
        disabled,
        onChange: (e) => typeof onChange === 'function' && onChange(e.target.value, e),
      }),
      hint ? h('span', { className: 'dui-field-hint' }, hint) : null
    );
  }

  function SearchField({ label, id, value = '', placeholder = '搜索…', shortcut = '⌘K', onChange, onClear }) {
    return h(
      'div',
      { className: 'dui-field' },
      label ? h('label', { className: 'dui-field-label', htmlFor: id }, label) : null,
      h(
        'div',
        { className: 'dui-input-wrap dui-input-wrap--has-suffix' },
        h('input', {
          id,
          type: 'search',
          className: 'dui-input',
          value,
          placeholder,
          onChange: (e) => typeof onChange === 'function' && onChange(e.target.value, e),
        }),
        h(
          'div',
          { className: 'dui-input-suffix' },
          value
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
                  'aria-label': '清空搜索',
                  onClick: () => (onClear ? onClear() : onChange && onChange('')),
                },
                '清空'
              )
            : shortcut
              ? h('kbd', { className: 'dui-kbd' }, shortcut)
              : null
        )
      )
    );
  }

  return { Input, Textarea, SearchField };
}
