/**
 * Host-React pre-exit index capture & deterministic focus handoff for dynamic lists (zero bundled React).
 */
function buildCollectionFocus({
  getVisibleIds = () => [],
  isDisabled = () => false,
  itemSelector = (id) => `[data-item="${String(id).replace(/"/g, '\\"')}"]`,
  emptyFallbackSelector = '[data-empty-action], button:not([disabled]), [href], [tabindex="0"]',
} = {}) {
  const listeners = new Set();
  let state = Object.freeze({ activeId: null });

  function enabledIds() {
    return (getVisibleIds() || []).filter((id) => id != null && !isDisabled(id)).map(String);
  }

  function emit(activeId) {
    state = Object.freeze({ activeId });
    for (const fn of listeners) fn(state);
    return state;
  }

  function captureBeforeExit(targetId) {
    const id = targetId == null ? state.activeId : String(targetId);
    const ordered = enabledIds();
    return Object.freeze({ targetId: id, ordered, index: id == null ? -1 : ordered.indexOf(id) });
  }

  function resolveNextId(snapshot) {
    const next = enabledIds();
    if (!next.length) return null;
    if (snapshot?.targetId && next.includes(snapshot.targetId)) return snapshot.targetId;
    const idx = snapshot && snapshot.index >= 0 ? snapshot.index : 0;
    return next[Math.min(idx, next.length - 1)] ?? null;
  }

  function focusResolved(root, nextId) {
    emit(nextId);
    if (!root || typeof root.querySelector !== 'function') return null;
    let target = nextId != null ? root.querySelector(itemSelector(nextId)) : null;
    if (target && !target.matches('button,input,select,textarea,a[href],[tabindex]')) {
      target = target.querySelector('button:not([disabled]),[tabindex="0"]') || target;
    }
    if (!target && emptyFallbackSelector) {
      target = root.querySelector(emptyFallbackSelector);
    }
    target?.focus?.({ preventScroll: true });
    return target || null;
  }

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setActive(id) {
      return emit(id == null ? null : String(id));
    },
    captureBeforeExit,
    resolveNextId,
    focusResolved,
    async actAndAdvance(targetId, mutateFn, root) {
      const snap = captureBeforeExit(targetId);
      await mutateFn(snap.targetId);
      await Promise.resolve();
      const nextId = resolveNextId(snap);
      const focused = focusResolved(root, nextId);
      return { nextId, focused };
    },
  };
}

export function createCollectionFocus(React) {
  if (!React || typeof React.useState !== 'function') return buildCollectionFocus(React);
  function useCollectionFocus(options = {}) {
    const ref = React.useRef(null);
    if (!ref.current) ref.current = buildCollectionFocus(options);
    const [snapshot, setSnapshot] = React.useState(() => ref.current.get());
    React.useEffect(() => ref.current.subscribe(setSnapshot), []);
    return [snapshot, ref.current];
  }
  useCollectionFocus.create = buildCollectionFocus;
  useCollectionFocus.useCollectionFocus = useCollectionFocus;
  return useCollectionFocus;
}
