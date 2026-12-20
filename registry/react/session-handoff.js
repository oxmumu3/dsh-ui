/**
 * Host-React honest host-session draft handoff & poll/mutation error-channel isolation (zero bundled React).
 */
function buildSessionHandoff({
  readSessionDraft = null,
  prefillSession,
} = {}) {
  const listeners = new Set();
  let state = Object.freeze({
    phase: 'idle',
    targetSessionId: null,
    draftText: '',
    existingDraft: null,
    mutationError: null,
    readStatus: 'idle',
    readError: null,
    lastSyncedAt: null,
  });

  function emit(patch) {
    state = Object.freeze({ ...state, ...patch });
    for (const fn of listeners) fn(state);
    return state;
  }

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setDraft(text) {
      return emit({ draftText: String(text ?? '') });
    },
    async handoff({ sessionId = 'active', text = state.draftText, policy = 'protect' } = {}) {
      const clean = String(text ?? '');
      if (typeof prefillSession !== 'function') {
        emit({ phase: 'failed', targetSessionId: sessionId, draftText: clean, mutationError: 'Missing prefillSession adapter' });
        return { ok: false, state };
      }
      emit({ phase: 'prefilling', targetSessionId: sessionId, draftText: clean, mutationError: null });
      try {
        const existing = typeof readSessionDraft === 'function' ? await readSessionDraft(sessionId) : null;
        if (existing && String(existing).trim() && policy === 'protect') {
          emit({
            phase: 'blocked-existing-draft',
            existingDraft: String(existing),
            draftText: clean,
          });
          return { ok: false, blocked: true, existingDraft: String(existing), state };
        }
        const merged =
          policy === 'append' && existing && String(existing).trim()
            ? `${String(existing).trimEnd()}\n${clean}`
            : clean;
        await prefillSession({ sessionId, text: merged, policy });
        emit({
          phase: 'prefilled-awaiting-send',
          draftText: '',
          existingDraft: null,
          mutationError: null,
        });
        return { ok: true, submitted: false, state };
      } catch (err) {
        emit({
          phase: 'failed',
          draftText: clean,
          mutationError: err?.message || 'Prefill failed',
        });
        return { ok: false, error: err?.message || 'Prefill failed', state };
      }
    },
    setMutationError(message) {
      return emit({ mutationError: message ? String(message) : null });
    },
    clearMutationError() {
      return emit({ mutationError: null, ...(state.phase === 'failed' ? { phase: 'idle' } : {}) });
    },
    recordPoll({ ok = true, error = null, syncedAt = Date.now() } = {}) {
      return emit({
        readStatus: ok ? 'ok' : 'error',
        readError: ok ? null : String(error || 'Sync failed'),
        lastSyncedAt: ok ? syncedAt : state.lastSyncedAt,
      });
    },
  };
}

export function createSessionHandoff(React) {
  if (!React || typeof React.useState !== 'function') return buildSessionHandoff(React);
  function useSessionHandoff(options = {}) {
    const ref = React.useRef(null);
    if (!ref.current) ref.current = buildSessionHandoff(options);
    const [snapshot, setSnapshot] = React.useState(() => ref.current.get());
    React.useEffect(() => ref.current.subscribe(setSnapshot), []);
    return [snapshot, ref.current];
  }
  useSessionHandoff.create = buildSessionHandoff;
  useSessionHandoff.useSessionHandoff = useSessionHandoff;
  return useSessionHandoff;
}
