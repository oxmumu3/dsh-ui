/**
 * Host-React CodeSnippet, KeyValueList & maskSecret helpers.
 */
export function maskSecret(secret = '', keepLast = 4) {
  const s = String(secret || '');
  if (!s) return '未配置';
  const tail = (Number.isInteger(keepLast) && keepLast > 0 && s.length > keepLast ? s.slice(-keepLast) : '');
  return `已配置 (••••${tail})`;
}

export function createCodeSnippet(React) {
  const h = React.createElement;

  function CodeSnippet({ language = 'text', code = '', onCopy }) {
    const [copied, setCopied] = React.useState(false);

    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(code);
      } catch {
        setCopied('请手动复制');
        return;
      }
      setCopied('已复制');
      if (typeof onCopy === 'function') onCopy(code);
      setTimeout(() => setCopied(false), 1500);
    };

    return h(
      'div',
      { className: 'dui-code-box' },
      h(
        'div',
        { className: 'dui-code-head' },
        h('span', null, language),
        h(
          'button',
          {
            type: 'button',
            className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
            onClick: handleCopy,
          },
          copied || '复制'
        )
      ),
      h('pre', { className: 'dui-code-pre' }, h('code', null, code))
    );
  }

  function KeyValueList({ items = [] }) {
    return h(
      'dl',
      { className: 'dui-kv-list', style: { margin: 0 } },
      items.flatMap((item, i) => [
        h('dt', { key: `k-${i}`, className: 'dui-kv-key' }, item.key),
        h('dd', { key: `v-${i}`, className: 'dui-kv-val', style: { margin: 0 } }, item.value),
      ])
    );
  }

  return { CodeSnippet, KeyValueList };
}
