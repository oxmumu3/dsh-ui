import { el } from './_dom.js';

export function maskSecret(secret = '', keepLast = 4) {
  const s = String(secret || '');
  if (!s) return '未配置';
  return `已配置 (••••${(Number.isInteger(keepLast) && keepLast > 0 && s.length > keepLast ? s.slice(-keepLast) : '')})`;
}

export function createCodeSnippet({ language = 'text', code = '', onCopy } = {}) {
  const copyBtn = el(
    'button',
    {
      type: 'button',
      className: 'dui-btn dui-btn--base dui-btn--ghost dui-btn--sm',
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(code);
        } catch {
          copyBtn.textContent = '请手动复制';
          return;
        }
        copyBtn.textContent = '已复制';
        if (typeof onCopy === 'function') onCopy(code);
        setTimeout(() => { copyBtn.textContent = '复制'; }, 1500);
      },
    },
    '复制'
  );

  return el('div', { className: 'dui-code-box' }, [
    el('div', { className: 'dui-code-head' }, [el('span', null, language), copyBtn]),
    el('pre', { className: 'dui-code-pre' }, el('code', null, code)),
  ]);
}

export function createKeyValueList({ items = [] } = {}) {
  return el(
    'dl',
    { className: 'dui-kv-list', style: 'margin:0' },
    items.flatMap((item) => [
      el('dt', { className: 'dui-kv-key' }, item.key),
      el('dd', { className: 'dui-kv-val', style: 'margin:0' }, item.value),
    ])
  );
}
