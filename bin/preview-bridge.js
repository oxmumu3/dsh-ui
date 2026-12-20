/**
 * Generic simulated DeepSeek Harness host bridge for local `preview.html` and `dsh-ui audit/3`.
 * Provides key-namespaced durable `hostStore`, fault-injectable `hostRpc`, `uiWorkspace` session
 * draft handoff protection, and black-box telemetry without locking plugins into dsh-ui primitives.
 */
export function installPreviewBridge(win = globalThis.window, options = {}) {
  if (!win) return null;
  const existing = win.__DSH_PREVIEW_HOST__;
  const backing = new Map(Object.entries(options.initialStore || existing?.exportStore?.() || {}));
  let faultMode = options.initialFault || existing?.getFault?.() || 'auto';
  let internalStorageOp = false;
  const heldQueue = [];
  const pollListeners = new Set();
  const sessionDrafts = new Map(Object.entries(options.sessionDrafts || {}));
  const rpcReceipts = new Map(Object.entries(options.initialReceipts || existing?.exportReceipts?.() || {}));

  const context = {
    theme: 'light',
    locale: 'zh-CN',
    workspacePath: 'workspace/current-project',
    sessionId: 'session-active-1',
    ...(existing?.context || {}),
    ...(options.context || {}),
  };

  const telemetry = existing?.telemetry || {
    storeWrites: 0,
    storeReads: 0,
    rpcDispatches: 0,
    rpcLookups: 0,
    sessionHandoffs: 0,
    clobberedDraft: false,
    rawLocalStorageWrites: 0,
    opIds: [],
  };

  const onWriteHooks = new Set();
  if (typeof options.onWrite === 'function') onWriteHooks.add(options.onWrite);

  function syncOut() {
    if (typeof win.__DSH_PERSIST_SYNC__ === 'function') {
      try {
        win.__DSH_PERSIST_SYNC__({
          store: Object.fromEntries(backing),
          receipts: Object.fromEntries(rpcReceipts),
        });
      } catch {
        /* Optional Playwright persistence binding */
      }
    }
  }

  function notifyWrite(entry) {
    for (const fn of onWriteHooks) fn(entry);
  }

  const hostStore = {
    get(key) {
      telemetry.storeReads += 1;
      const k = String(key);
      return backing.has(k) ? backing.get(k) : null;
    },
    getItem(key) {
      return hostStore.get(key);
    },
    set(key, value) {
      const k = String(key);
      const str = String(value);
      if (faultMode === 'write-error') {
        const err = Error('Simulated host storage write failure');
        err.effect = 'none';
        throw err;
      }
      backing.set(k, str);
      telemetry.storeWrites += 1;
      syncOut();
      notifyWrite({ kind: 'store', key: k, value: str, writes: telemetry.storeWrites });
      if (
        faultMode === 'lost-receipt' ||
        (faultMode === 'auto' && options.autoLostKey && k === options.autoLostKey && telemetry.storeWrites === 1)
      ) {
        throw Error('Simulated lost receipt');
      }
    },
    setItem(key, value) {
      return hostStore.set(key, value);
    },
    remove(key) {
      if (faultMode === 'write-error') {
        const err = Error('Simulated host storage remove failure');
        err.effect = 'none';
        throw err;
      }
      backing.delete(String(key));
      telemetry.storeWrites += 1;
      syncOut();
    },
    removeItem(key) {
      return hostStore.remove(key);
    },
  };

  const hostRpc = {
    async dispatch(opId, payload = {}, handler = null) {
      const id = String(opId || `op-${telemetry.rpcDispatches + 1}`);
      const perform = async () => {
        if (rpcReceipts.has(id)) return rpcReceipts.get(id);
        if (faultMode === 'write-error') {
          const err = Error('Simulated RPC failure before side effect');
          err.effect = 'none';
          throw err;
        }
        telemetry.rpcDispatches += 1;
        telemetry.opIds.push(id);
        const computed =
          typeof handler === 'function'
            ? await handler(id, payload)
            : { id, status: 'applied', payload };
        rpcReceipts.set(id, computed);
        syncOut();
        notifyWrite({ kind: 'rpc', key: id, value: computed, writes: telemetry.rpcDispatches });
        if (faultMode === 'lost-receipt') {
          throw Error('Simulated lost receipt');
        }
        return computed;
      };

      if (faultMode === 'hold-response') {
        return new Promise((resolve, reject) => {
          heldQueue.push({
            opId: id,
            payload,
            release: async () => {
              try {
                const prev = faultMode;
                faultMode = 'none';
                const out = await perform();
                faultMode = prev === 'hold-response' ? 'none' : prev;
                resolve(out);
              } catch (err) {
                reject(err);
              }
            },
          });
        });
      }
      return perform();
    },
    async lookup(opId, handler = null) {
      telemetry.rpcLookups += 1;
      const id = String(opId || '');
      if (typeof handler === 'function') return handler(id);
      return rpcReceipts.get(id) ?? null;
    },
  };

  const uiWorkspace = {
    async readSessionDraft(sessionId = context.sessionId) {
      if (faultMode === 'existing-session-draft' && !sessionDrafts.has(sessionId)) {
        return '用户在会话框里尚未发送的半句草稿';
      }
      return sessionDrafts.get(sessionId) ?? '';
    },
    async openSession({ sessionId = context.sessionId, prefill = '', policy = 'protect' } = {}) {
      if (faultMode === 'write-error') {
        const err = Error('Simulated session handoff failure');
        err.effect = 'none';
        throw err;
      }
      const existingDraft = await uiWorkspace.readSessionDraft(sessionId);
      if (existingDraft && String(existingDraft).trim() && policy === 'overwrite') {
        telemetry.clobberedDraft = true;
      } else if (existingDraft && String(existingDraft).trim() && policy === 'protect') {
        const err = Error('Target session already has an unsent draft');
        err.code = 'EXISTING_DRAFT';
        err.existingDraft = existingDraft;
        throw err;
      }
      telemetry.sessionHandoffs += 1;
      const nextText =
        policy === 'append' && existingDraft
          ? `${String(existingDraft).trimEnd()}\n${prefill}`
          : String(prefill ?? '');
      sessionDrafts.set(sessionId, nextText);
      notifyWrite({ kind: 'handoff', key: sessionId, value: nextText, writes: telemetry.sessionHandoffs });
      return { ok: true, sessionId, draft: nextText, submitted: false };
    },
  };

  // Instrument unbridged raw localStorage writes without throwing on legacy readers (#18 Catch #1).
  if (win.Storage && !win.Storage.prototype.__dshInstrumented) {
    const origSet = win.Storage.prototype.setItem;
    Object.defineProperty(win.Storage.prototype, '__dshInstrumented', { value: true });
    win.Storage.prototype.setItem = function patchedSetItem(k, v) {
      if (!internalStorageOp && this === win.localStorage) {
        telemetry.rawLocalStorageWrites += 1;
      }
      return origSet.call(this, k, v);
    };
  }

  const bridge = {
    context,
    hostStore,
    storage: hostStore,
    hostRpc,
    uiWorkspace,
    telemetry,
    getFault: () => faultMode,
    setFault(next) {
      faultMode = next || 'none';
      return faultMode;
    },
    onWrite(fn) {
      onWriteHooks.add(fn);
      return () => onWriteHooks.delete(fn);
    },
    onPoll(fn) {
      pollListeners.add(fn);
      return () => pollListeners.delete(fn);
    },
    async triggerPollTick(payload = { ok: true, syncedAt: Date.now() }) {
      for (const fn of pollListeners) await fn(payload);
      win.dispatchEvent?.(new win.CustomEvent('dsh:poll-tick', { detail: payload }));
      return pollListeners.size;
    },
    heldCount: () => heldQueue.length,
    async releaseHeld(index = 0) {
      if (!heldQueue.length) return false;
      const [item] = heldQueue.splice(index, 1);
      if (item) await item.release();
      return true;
    },
    async releaseAllHeld() {
      while (heldQueue.length) {
        const item = heldQueue.shift();
        await item.release();
      }
    },
    exportStore: () => Object.fromEntries(backing),
    exportReceipts: () => Object.fromEntries(rpcReceipts),
    runInternalStorage(fn) {
      internalStorageOp = true;
      try {
        return fn();
      } finally {
        internalStorageOp = false;
      }
    },
  };

  win.__DSH_PREVIEW_HOST__ = bridge;
  return bridge;
}
