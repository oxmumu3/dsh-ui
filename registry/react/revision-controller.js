/**
 * Host-React monotonic object revision & abort-epoch fence (zero bundled React).
 */
function buildRevisionStore({ objectId = 'default', initial = null, cancelOnAmend = true } = {}) {
  const listeners = new Set();
  let controller = null;
  let epoch = 0;
  let state = Object.freeze({
    objectId,
    rev: 1,
    epoch: 0,
    value: initial,
    status: 'idle',
    activeRev: null,
  });

  function emit(patch) {
    state = Object.freeze({ ...state, ...patch });
    for (const fn of listeners) fn(state);
    return state;
  }

  function abortActive() {
    if (controller) {
      const prev = controller;
      controller = null;
      prev.abort();
    }
    epoch += 1;
  }

  function isCurrent(ticket) {
    return Boolean(
      ticket &&
        !ticket.signal?.aborted &&
        ticket.objectId === state.objectId &&
        ticket.rev === state.rev &&
        ticket.epoch === epoch &&
        state.status !== 'stopped',
    );
  }

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    amend(nextOrUpdater, { cancelInFlight = cancelOnAmend } = {}) {
      const value = typeof nextOrUpdater === 'function' ? nextOrUpdater(state.value) : nextOrUpdater;
      if (cancelInFlight) abortActive();
      return emit({
        rev: state.rev + 1,
        epoch,
        value,
        status: cancelInFlight ? 'idle' : state.status,
        activeRev: cancelInFlight ? null : state.activeRev,
      });
    },
    begin() {
      abortActive();
      controller = new AbortController();
      const ticket = Object.freeze({
        objectId: state.objectId,
        rev: state.rev,
        epoch,
        signal: controller.signal,
      });
      emit({ epoch, status: 'running', activeRev: state.rev });
      return ticket;
    },
    stop() {
      abortActive();
      return emit({ epoch, status: 'stopped', activeRev: null });
    },
    isCurrent,
    guard(ticket, applyFn) {
      if (!isCurrent(ticket)) return { accepted: false, stale: true, state };
      controller = null;
      const nextValue = typeof applyFn === 'function' ? applyFn(state) : undefined;
      emit({
        status: 'idle',
        activeRev: null,
        ...(nextValue !== undefined ? { value: nextValue } : {}),
      });
      return { accepted: true, stale: false, result: nextValue, state };
    },
  };
}

export function createRevisionController(React) {
  if (!React || typeof React.useState !== 'function') return buildRevisionStore(React);
  function useRevisionController(options = {}) {
    const ref = React.useRef(null);
    if (!ref.current) ref.current = buildRevisionStore(options);
    const [snapshot, setSnapshot] = React.useState(() => ref.current.get());
    React.useEffect(() => ref.current.subscribe(setSnapshot), []);
    return [snapshot, ref.current];
  }
  useRevisionController.create = buildRevisionStore;
  useRevisionController.useRevisionController = useRevisionController;
  return useRevisionController;
}
