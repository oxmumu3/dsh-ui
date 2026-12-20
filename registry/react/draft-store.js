/**
 * Host-React authoritative readback, dirty-draft isolation & draft-vs-committed undo store (zero bundled React).
 */
function buildDraftStore({
  initial = null,
  read = null,
  write = null,
  mode = 'staged',
  verifyReadback = true,
  isEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b),
} = {}) {
  const listeners = new Set();
  let state = Object.freeze({
    committed: initial,
    draft: initial,
    rev: 1,
    history: Object.freeze([]),
    approvedRev: null,
    isDirty: false,
    saving: false,
    saveError: null,
  });

  function emit(patch) {
    state = Object.freeze({ ...state, ...patch });
    for (const fn of listeners) fn(state);
    return state;
  }

  async function commit(overrideValue) {
    const candidate = overrideValue !== undefined ? overrideValue : state.draft;
    const prevCommitted = state.committed;
    const prevRev = state.rev;
    emit({ saving: true, saveError: null });
    try {
      if (typeof write === 'function') await write(candidate);
      let authoritative = candidate;
      if (verifyReadback && typeof read === 'function') {
        const readBack = await read();
        if (readBack !== undefined) authoritative = readBack;
        if (!isEqual(authoritative, candidate)) {
          throw Error('Authoritative readback did not match written state');
        }
      }
      const changed = !isEqual(authoritative, prevCommitted);
      const history = changed
        ? Object.freeze([...state.history, Object.freeze({ rev: prevRev, value: prevCommitted })])
        : state.history;
      emit({
        committed: authoritative,
        draft: authoritative,
        rev: changed ? prevRev + 1 : prevRev,
        history,
        approvedRev: null,
        isDirty: false,
        saving: false,
        saveError: null,
      });
      return { ok: true, value: authoritative, state };
    } catch (err) {
      emit({
        committed: prevCommitted,
        draft: mode === 'atomic' ? prevCommitted : candidate,
        isDirty: mode === 'atomic' ? false : !isEqual(candidate, prevCommitted),
        saving: false,
        saveError: err?.message || 'Save failed',
      });
      return { ok: false, error: err?.message || 'Save failed', state };
    }
  }

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async hydrate() {
      if (typeof read !== 'function') return state;
      const val = await read();
      if (val === undefined) return state;
      return emit({
        committed: val,
        draft: state.isDirty ? state.draft : val,
        isDirty: state.isDirty ? !isEqual(state.draft, val) : false,
      });
    },
    edit(nextOrUpdater) {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(state.draft) : nextOrUpdater;
      if (mode === 'atomic') return commit(next);
      return emit({
        draft: next,
        isDirty: !isEqual(next, state.committed),
        approvedRev: null,
        saveError: null,
      });
    },
    approve(rev = state.rev) {
      if (state.isDirty || rev !== state.rev) return state;
      return emit({ approvedRev: rev });
    },
    commit,
    discardDraft() {
      return emit({ draft: state.committed, isDirty: false, saveError: null });
    },
    async rollbackCommitted() {
      if (!state.history.length) return { ok: false, state };
      const previous = state.history[state.history.length - 1];
      const remaining = Object.freeze(state.history.slice(0, -1));
      emit({ saving: true, saveError: null });
      try {
        if (typeof write === 'function') await write(previous.value);
        emit({
          committed: previous.value,
          draft: previous.value,
          rev: state.rev + 1,
          history: remaining,
          approvedRev: null,
          isDirty: false,
          saving: false,
          saveError: null,
        });
        return { ok: true, value: previous.value, state };
      } catch (err) {
        emit({ saving: false, saveError: err?.message || 'Rollback failed' });
        return { ok: false, error: err?.message || 'Rollback failed', state };
      }
    },
  };
}

export function createDraftStore(React) {
  if (!React || typeof React.useState !== 'function') return buildDraftStore(React);
  function useDraftStore(options = {}) {
    const ref = React.useRef(null);
    if (!ref.current) ref.current = buildDraftStore(options);
    const [snapshot, setSnapshot] = React.useState(() => ref.current.get());
    React.useEffect(() => ref.current.subscribe(setSnapshot), []);
    return [snapshot, ref.current];
  }
  useDraftStore.create = buildDraftStore;
  useDraftStore.useDraftStore = useDraftStore;
  return useDraftStore;
}
