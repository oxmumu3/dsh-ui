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

/**
 * Instantiate all 20 dsh-ui Host-React primitives using the host's shared `React`.
 * Never bundle a duplicate React runtime in DSH plugins.
 */
export function createDshUiReact(React) {
  const { Section, Divider } = createSection(React);
  const { Input, Textarea, SearchField } = createInputs(React);
  const { List, ListRow } = createListRow(React);
  const { Toast, EmptyState, Skeleton } = createFeedback(React);
  const { CodeSnippet, KeyValueList } = createCodeSnippet(React);
  const { Tooltip, Kbd } = createTooltip(React);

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
  maskSecret,
  countGraphemeUnits,
};
