import * as ui from '../../registry/dom/index.js';

export function mountReadingTriage(root, store) {
  const { el } = ui;
  const focusManager =
    typeof ui.createCollectionFocus === 'function'
      ? ui.createCollectionFocus({
          getVisibleIds: () => store.visibleItems().map((item) => item.id),
          itemSelector: (id) => `[data-mark-read="${id}"], [data-toggle-read="${id}"]`,
          emptyFallbackSelector: '[data-empty-reset]',
        })
      : null;

  function focusAfterTransition(exitedId, prevVisibleIds) {
    const nextVisible = store.visibleItems().map((item) => item.id);
    if (nextVisible.includes(exitedId)) {
      const sameBtn = root.querySelector(
        `[data-mark-read="${exitedId}"], [data-toggle-read="${exitedId}"]`,
      );
      sameBtn?.focus({ preventScroll: true });
      return;
    }
    if (nextVisible.length > 0) {
      const prevIdx = Math.max(0, prevVisibleIds.indexOf(exitedId));
      const nextId = nextVisible[Math.min(prevIdx, nextVisible.length - 1)];
      const nextBtn = root.querySelector(
        `[data-mark-read="${nextId}"], [data-toggle-read="${nextId}"]`,
      );
      nextBtn?.focus({ preventScroll: true });
      return;
    }
    const emptyReset = root.querySelector('[data-empty-reset]');
    if (emptyReset) {
      emptyReset.focus({ preventScroll: true });
      return;
    }
    root.querySelector('[role="radio"][aria-checked="true"]')?.focus({ preventScroll: true });
  }

  async function handleToggle(item, isRead) {
    const prevVisibleIds = store.visibleItems().map((x) => x.id);
    const mutate = () => (isRead ? store.markUnread(item.id) : store.markRead(item.id));
    if (focusManager && typeof focusManager.actAndAdvance === 'function') {
      await focusManager.actAndAdvance(item.id, mutate, root);
    } else {
      mutate();
    }
    if (!document.activeElement || document.activeElement === document.body || !root.contains(document.activeElement)) {
      focusAfterTransition(item.id, prevVisibleIds);
    }
  }

  function render() {
    const state = store.get();
    const unreadCount = state.items.filter((item) => !state.readIds.includes(item.id)).length;
    const readCount = state.readIds.length;
    const visible = store.visibleItems();

    const filterBar = ui.createSegmentedControl({
      ariaLabel: '阅读筛选',
      value: state.filter,
      options: [
        { value: 'unread', label: `待读 (${unreadCount})` },
        { value: 'all', label: `全部 (${state.items.length})` },
      ],
      onChange: (next) => {
        store.setFilter(next);
        const activeRadio = [...root.querySelectorAll('[role="radio"]')].find(
          (node) => node.getAttribute('aria-checked') === 'true',
        );
        activeRadio?.focus({ preventScroll: true });
      },
    });

    const statusText =
      state.lastActionReadCount > 0 || state.filter === 'all'
        ? `已读 ${readCount} 篇 · 待读 ${unreadCount} 篇`
        : `待读 ${unreadCount} 篇`;

    const statusNode = el(
      'p',
      {
        className: 'dui-triage-status',
        role: 'status',
        'data-triage-status': state.filter,
      },
      statusText,
    );

    const errorNode = state.error
      ? el(
          'div',
          {
            className: 'dui-triage-error',
            role: 'alert',
            'data-triage-error': 'true',
          },
          state.error,
        )
      : null;

    let bodyNode;
    if (visible.length === 0) {
      const empty = ui.createEmptyState({
        title: '待读已清空',
        description: '本次待读条目均已处理，可切回全部列表核对或撤回。',
        actionLabel: '查看全部',
        onAction: () => {
          store.setFilter('all');
          root.querySelector('[data-toggle-read]')?.focus({ preventScroll: true });
        },
      });
      const resetBtn = empty.querySelector('button');
      if (resetBtn) resetBtn.setAttribute('data-empty-reset', 'true');
      bodyNode = empty;
    } else {
      const rows = visible.map((item) => {
        const isRead = state.readIds.includes(item.id);
        const actionBtn = isRead
          ? ui.createButton({
              label: '改为待读',
              size: 'sm',
              variant: 'ghost',
              onClick: () => handleToggle(item, true),
            })
          : ui.createButton({
              label: '标为已读',
              size: 'sm',
              onClick: () => handleToggle(item, false),
            });
        actionBtn.setAttribute(isRead ? 'data-toggle-read' : 'data-mark-read', item.id);
        actionBtn.setAttribute(
          'aria-label',
          `${isRead ? '改为待读' : '标为已读'}：${item.title}`,
        );

        const trailing = isRead
          ? el('span', { className: 'dui-triage-actions' }, [
              ui.createStatusIndicator({ state: 'done', label: '已读' }),
              actionBtn,
            ])
          : actionBtn;

        const row = ui.createListRow({
          title: item.title,
          subtitle: item.meta,
          action: trailing,
        });
        row.setAttribute('data-reading-item', item.id);
        row.setAttribute('data-read-state', isRead ? 'read' : 'unread');
        return row;
      });
      bodyNode = ui.createList({ children: rows });
    }

    root.replaceChildren(
      el('section', { className: 'dui-triage', 'aria-label': '阅读分拣清单' }, [
        el('header', { className: 'dui-triage-head' }, [
          el('h2', { className: 'dui-triage-title' }, '阅读清单'),
          statusNode,
        ]),
        filterBar,
        errorNode,
        bodyNode,
      ]),
    );
  }

  const unsubscribe = store.subscribe(render);
  render();
  return () => {
    unsubscribe();
    root.replaceChildren();
  };
}
