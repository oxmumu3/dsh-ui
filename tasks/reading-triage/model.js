// Right-sidebar reading triage model: zero-ceremony reversible local mutations backed by hostStore readback.
export const sampleItems = Object.freeze([
  {
    id: 'item-1',
    title: '01 · Cordis 插槽契约与窄栏滚动边界核对',
    meta: '架构周报 · 4 分钟',
  },
  {
    id: 'item-2',
    title: '02 · 异步回执丢失时的只读核对与幂等恢复',
    meta: '工程复盘 · 3 分钟',
  },
  {
    id: 'item-3',
    title: '03 · 宿主语义令牌与明暗主题对比度基线',
    meta: '设计规范 · 2 分钟',
  },
]);

function resolveBridgeStore(explicitStore) {
  if (explicitStore) return explicitStore;
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  return (
    g.__DSH_PREVIEW_HOST__?.hostStore ||
    g.__DSH_PREVIEW_HOST__?.storage ||
    g.__DSH_PREVIEW_HOST__?.store ||
    g.dshPreviewHost?.hostStore ||
    g.dshPreviewHost?.store ||
    null
  );
}

function activeFaultMode(faultFn) {
  const local = typeof faultFn === 'function' ? faultFn() : 'none';
  if (local && local !== 'none') return local;
  const host = typeof globalThis !== 'undefined' ? globalThis.__DSH_PREVIEW_HOST__ : null;
  if (!host) return 'none';
  if (typeof host.getFault === 'function') return host.getFault() || 'none';
  return host.fault || 'none';
}

export function readingAdapter({
  store,
  key = 'dsh-ui.reading-triage.v1',
  fault = () => 'none',
} = {}) {
  const filterKey = `${key}.filter`;
  const memory = new Map([
    [key, JSON.stringify(['item-3'])],
    [filterKey, 'unread'],
  ]);

  function readRaw() {
    const target = resolveBridgeStore(store);
    const raw = target
      ? typeof target.get === 'function'
        ? target.get(key)
        : typeof target.getItem === 'function'
          ? target.getItem(key)
          : undefined
      : memory.get(key);
    if (raw === undefined || raw === null) return ['item-3'];
    if (Array.isArray(raw)) return [...raw];
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return ['item-3'];
      }
    }
    if (Array.isArray(raw?.readIds)) return [...raw.readIds];
    return ['item-3'];
  }

  function writeRaw(ids) {
    if (activeFaultMode(fault) === 'write-error') {
      throw new Error('保存已读状态失败');
    }
    const clean = [...new Set(ids.filter((id) => typeof id === 'string' && id))];
    const serialized = JSON.stringify(clean);
    const target = resolveBridgeStore(store);
    if (target) {
      if (typeof target.set === 'function') {
        target.set(key, serialized);
      } else if (typeof target.setItem === 'function') {
        target.setItem(key, serialized);
      }
      const verified = readRaw();
      if (!Array.isArray(verified) || verified.length !== clean.length || clean.some((id) => !verified.includes(id))) {
        throw new Error('未能读回已保存的阅读状态');
      }
      return verified;
    }
    memory.set(key, serialized);
    return [...clean];
  }

  function readFilter() {
    const target = resolveBridgeStore(store);
    const raw = target
      ? typeof target.get === 'function'
        ? target.get(filterKey)
        : typeof target.getItem === 'function'
          ? target.getItem(filterKey)
          : undefined
      : memory.get(filterKey);
    return raw === 'all' ? 'all' : 'unread';
  }

  function writeFilter(nextFilter) {
    const normalized = nextFilter === 'all' ? 'all' : 'unread';
    if (activeFaultMode(fault) === 'write-error') {
      throw new Error('保存筛选状态失败');
    }
    const target = resolveBridgeStore(store);
    if (target) {
      if (typeof target.set === 'function') {
        target.set(filterKey, normalized);
      } else if (typeof target.setItem === 'function') {
        target.setItem(filterKey, normalized);
      }
      return normalized;
    }
    memory.set(filterKey, normalized);
    return normalized;
  }

  return {
    items: () => sampleItems,
    readIds: () => readRaw(),
    saveReadIds: (ids) => writeRaw(ids),
    readFilter: () => readFilter(),
    saveFilter: (nextFilter) => writeFilter(nextFilter),
  };
}

export function createReadingTriage(adapter = readingAdapter()) {
  const listeners = new Set();
  const items = adapter.items();
  const validIds = new Set(items.map((item) => item.id));
  let initialRead = ['item-3'];
  let initialFilter = 'unread';
  let initialError = '';
  try {
    initialRead = (adapter.readIds() || []).filter((id) => validIds.has(id));
    if (typeof adapter.readFilter === 'function') {
      initialFilter = adapter.readFilter() === 'all' ? 'all' : 'unread';
    }
  } catch {
    initialError = '读取阅读记录失败，当前显示默认列表。';
  }

  let state = Object.freeze({
    filter: initialFilter,
    items,
    readIds: Object.freeze([...new Set(initialRead)]),
    lastActionReadCount: Math.max(0, initialRead.filter((id) => id !== 'item-3').length),
    error: initialError,
  });

  function publish(patch) {
    state = Object.freeze({ ...state, ...patch });
    for (const fn of listeners) fn(state);
  }

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setFilter(filter) {
      if (filter !== 'unread' && filter !== 'all') return;
      try {
        if (typeof adapter.saveFilter === 'function') adapter.saveFilter(filter);
      } catch {
        /* View filter remains usable in-memory when storage rejects */
      }
      publish({ filter, error: '' });
    },
    markRead(id) {
      if (!validIds.has(id) || state.readIds.includes(id)) return true;
      const next = [...state.readIds, id];
      try {
        const verified = adapter.saveReadIds(next).filter((x) => validIds.has(x));
        publish({
          readIds: Object.freeze([...new Set(verified)]),
          lastActionReadCount: verified.filter((x) => x !== 'item-3').length,
          error: '',
        });
        return true;
      } catch {
        publish({ error: '保存失败，仍保留在待读清单。' });
        return false;
      }
    },
    markUnread(id) {
      if (!validIds.has(id) || !state.readIds.includes(id)) return true;
      const next = state.readIds.filter((x) => x !== id);
      try {
        const verified = adapter.saveReadIds(next).filter((x) => validIds.has(x));
        publish({
          readIds: Object.freeze([...new Set(verified)]),
          lastActionReadCount: verified.filter((x) => x !== 'item-3').length,
          error: '',
        });
        return true;
      } catch {
        publish({ error: '保存失败，仍保留原状态。' });
        return false;
      }
    },
    visibleItems() {
      return state.filter === 'unread'
        ? state.items.filter((item) => !state.readIds.includes(item.id))
        : state.items;
    },
  };
}
