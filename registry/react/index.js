import { createPanelShell } from './panel-shell.js';
import { createTopbar } from './topbar.js';
import { createSection } from './section.js';
import { createColophon } from './colophon.js';
import { createButton } from './button.js';
import { createSegmentedControl } from './segmented-control.js';
import { createTabs } from './tabs.js';
import { createSwitch } from './switch.js';
import { createInputs } from './input.js';
import { createSettingsRow } from './settings-row.js';
import { createCard } from './card.js';
import { createListRow } from './list-row.js';
import { createStatusIndicator } from './status-indicator.js';
import { createDialog } from './dialog.js';
import { createFeedback } from './feedback.js';
import { createActionCard, countGraphemeUnits } from './action-card.js';
import { createExecutionTrace } from './execution-trace.js';
import { createApprovalBanner } from './approval-banner.js';
import { createCodeSnippet, maskSecret } from './code-snippet.js';
import { createTooltip } from './tooltip.js';
import { createRevisionController } from './revision-controller.js';
import { createTransactionGate } from './transaction-gate.js';
import { createCollectionFocus } from './collection-focus.js';
import { createDraftStore } from './draft-store.js';
import { createSessionHandoff } from './session-handoff.js';

/**
 * Instantiate all dsh-ui Host-React visual & headless journey primitives using the host's shared `React`.
 * Never bundle a duplicate React runtime in DSH plugins.
 */
export function createDshUiReact(React) {
  const { Section, Divider } = createSection(React);
  const { Input, Textarea, SearchField } = createInputs(React);
  const { List, ListRow } = createListRow(React);
  const { Toast, EmptyState, Skeleton } = createFeedback(React);
  const { CodeSnippet, KeyValueList } = createCodeSnippet(React);
  const { Tooltip, Kbd } = createTooltip(React);
  const useRevisionController = createRevisionController(React);
  const useTransactionGate = createTransactionGate(React);
  const useCollectionFocus = createCollectionFocus(React);
  const useDraftStore = createDraftStore(React);
  const useSessionHandoff = createSessionHandoff(React);

  return {
    PanelShell: createPanelShell(React),
    Topbar: createTopbar(React),
    Section,
    Divider,
    Colophon: createColophon(React),
    Button: createButton(React),
    SegmentedControl: createSegmentedControl(React),
    Tabs: createTabs(React),
    Switch: createSwitch(React),
    Input,
    Textarea,
    SearchField,
    SettingsRow: createSettingsRow(React),
    Card: createCard(React),
    List,
    ListRow,
    StatusIndicator: createStatusIndicator(React),
    Dialog: createDialog(React),
    Toast,
    EmptyState,
    Skeleton,
    ActionCard: createActionCard(React),
    ExecutionTrace: createExecutionTrace(React),
    ApprovalBanner: createApprovalBanner(React),
    CodeSnippet,
    KeyValueList,
    Tooltip,
    Kbd,
    useRevisionController,
    useTransactionGate,
    useCollectionFocus,
    useDraftStore,
    useSessionHandoff,
    createRevisionController: useRevisionController.create,
    createTransactionGate: useTransactionGate.create,
    createCollectionFocus: useCollectionFocus.create,
    createDraftStore: useDraftStore.create,
    createSessionHandoff: useSessionHandoff.create,
    maskSecret,
    countGraphemeUnits,
  };
}

export {
  createPanelShell,
  createTopbar,
  createSection,
  createColophon,
  createButton,
  createSegmentedControl,
  createTabs,
  createSwitch,
  createInputs,
  createSettingsRow,
  createCard,
  createListRow,
  createStatusIndicator,
  createDialog,
  createFeedback,
  createActionCard,
  createExecutionTrace,
  createApprovalBanner,
  createCodeSnippet,
  createTooltip,
  createRevisionController,
  createTransactionGate,
  createCollectionFocus,
  createDraftStore,
  createSessionHandoff,
  maskSecret,
  countGraphemeUnits,
};
