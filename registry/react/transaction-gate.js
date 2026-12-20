/**
 * Host-React 5-state effect certainty lattice & single-flight transaction gate (zero bundled React).
 */
function buildTransactionGate({
  execute,
  lookup = null,
  verifyReceipt,
  uid = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `op-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
} = {}) {
  const listeners = new Set();
  const canLookup = typeof lookup === 'function';
  let latestRev = 0;
  let state = Object.freeze({
    phase: 'idle',
    opId: null,
    rev: 0,
    receipt: null,
    error: null,
    effect: 'none',
    canLookup,
  });

  function emit(patch) {
    state = Object.freeze({ ...state, ...patch, canLookup });
    for (const fn of listeners) fn(state);
    return state;
  }

  return {
    get: () => state,
    canLookup,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async submit(payload, { rev = state.rev || 1, signal } = {}) {
      if (state.phase === 'running' || state.phase === 'unknown') {
        return { skipped: true, reason: state.phase, state };
      }
      if (typeof execute !== 'function' || typeof verifyReceipt !== 'function') {
        return {
          skipped: false,
          state: emit({
            phase: 'failed',
            opId: null,
            rev,
            receipt: null,
            error: 'Missing execute or verifyReceipt authority',
            effect: 'none',
          }),
        };
      }
      latestRev = Math.max(latestRev, rev);
      const opId = String(uid());
      emit({ phase: 'running', opId, rev, receipt: null, error: null, effect: 'unknown' });
      try {
        const res = await execute(opId, payload, { rev, signal });
        if (signal?.aborted || rev < latestRev) return { skipped: true, stale: true, state };
        if (res?.status === 'refused' || res?.effect === 'none') {
          return {
            skipped: false,
            state: emit({
              phase: 'failed',
              receipt: null,
              error: res?.error || 'Operation refused without side effects',
              effect: 'none',
            }),
          };
        }
        if (verifyReceipt(res, { opId, rev }) === true) {
          return {
            skipped: false,
            state: emit({ phase: 'confirmed', receipt: res, error: null, effect: 'confirmed' }),
          };
        }
        return {
          skipped: false,
          state: emit({ phase: 'unknown', receipt: null, error: 'Unverified receipt', effect: 'unknown' }),
        };
      } catch (err) {
        if (signal?.aborted || rev < latestRev) return { skipped: true, stale: true, state };
        if (err?.effect === 'none') {
          return {
            skipped: false,
            state: emit({ phase: 'failed', receipt: null, error: err?.message || 'Failed before effect', effect: 'none' }),
          };
        }
        return {
          skipped: false,
          state: emit({ phase: 'unknown', receipt: null, error: err?.message || 'Receipt uncertain', effect: 'unknown' }),
        };
      }
    },
    async reconcile() {
      if (state.phase !== 'unknown' || !canLookup) return state;
      const { opId, rev } = state;
      emit({ error: null });
      try {
        const res = await lookup(opId, { rev });
        if (state.opId !== opId) return state;
        if (typeof verifyReceipt === 'function' && verifyReceipt(res, { opId, rev }) === true) {
          return emit({ phase: 'confirmed', receipt: res, error: null, effect: 'confirmed' });
        }
        if (res?.effect === 'none' || res?.status === 'not_found') {
          return emit({ phase: 'failed', receipt: null, error: 'No side effect recorded', effect: 'none' });
        }
        return emit({ phase: 'unknown', error: 'Outcome still unconfirmed', effect: 'unknown' });
      } catch (err) {
        return emit({ phase: 'unknown', error: err?.message || 'Lookup failed', effect: 'unknown' });
      }
    },
    invalidateRevision(nextRev) {
      latestRev = Math.max(latestRev, nextRev);
      if (state.phase !== 'unknown') {
        emit({ phase: 'idle', opId: null, rev: nextRev, receipt: null, error: null, effect: 'none' });
      }
      return state;
    },
    reset({ force = false } = {}) {
      if (state.phase === 'running' || (state.phase === 'unknown' && !force)) return state;
      return emit({ phase: 'idle', opId: null, receipt: null, error: null, effect: 'none' });
    },
  };
}

export function createTransactionGate(React) {
  if (!React || typeof React.useState !== 'function') return buildTransactionGate(React);
  function useTransactionGate(options = {}) {
    const ref = React.useRef(null);
    if (!ref.current) ref.current = buildTransactionGate(options);
    const [snapshot, setSnapshot] = React.useState(() => ref.current.get());
    React.useEffect(() => ref.current.subscribe(setSnapshot), []);
    return [snapshot, ref.current];
  }
  useTransactionGate.create = buildTransactionGate;
  useTransactionGate.useTransactionGate = useTransactionGate;
  return useTransactionGate;
}
