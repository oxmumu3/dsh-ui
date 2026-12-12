# DSH UI Quick Spec (Creator Mode · QUICK-UI.md)

Target: DeepSeek Harness (DSH) Electron/Web plugin UIs. Zero-dependency, host-native, anti-slop.
Copy sources into your plugin (`npx @oxmumu3/dsh-ui init --prefix <yourprefix>`) rather than bundling bloated third-party UI kits or importing unstable private host UI packages.

## 7 Non-Negotiable DSH Rules
1. **Never import private host UI packages** (`@deepseek-ai/dsh-client-ui-primitives`). Copy source primitives and prefix classes (`.<p>-btn`).
2. **Share Host React**: Use `const React = require('react'); const h = React.createElement;` inside `window.__ModuleLoader__.load`. Never bundle a duplicate `react`.
3. **Tokens only (Light + Dark parity)**: Map exclusively to `--dsw-alias-*` via `tokens/dsh-tokens.css`. Support `body[data-ds-dark-theme]` and `[data-theme="dark"]`. Zero raw `#hex` in views.
4. **Split-pane `@container` responsiveness**: Put `container-type: inline-size` on root panel; write `@container (max-width: 640px / 420px)` — NEVER `@media (max-width)` (window width breaks split panes).
5. **DSH `0.2.3+` Squircle guard (`corner-shape: round`)**: Host sets `corner-shape: superellipse(1.5)` globally. Always pair `border-radius: 50%` or `999px` on dots, icon buttons, and switches with `corner-shape: round`.
6. **2-Level Button Specificity**: Style buttons with two classes (e.g. `.dui-btn.dui-btn--base`) so global `button { padding: 0 }` resets never crush button geometry.
7. **Zero AI Slop & Owned Scroll**: Direct `<h2>` titles (no uppercase eyebrow kickers or decorative pills), `SegmentedControl` instead of button walls, pulse ONLY on `running` status dots with mandatory text labels, native `<dialog>`, and NO `<iframe` or duplicate chat composer in main slots.

## Key Host Tokens (`--dsw-alias-*`)
- `--dui-bg` -> `--dsw-alias-bg-base` (light `#ffffff`, dark `#151517`): Primary panel canvas
- `--dui-surface` -> `--dsw-alias-card-fill` (light `#fafafa`, dark `#212123`): Flat card, settings group, and primary elevated surface
- `--dui-surface-hover` -> `--dsw-alias-card-fill-hover` (light `#f5f5f5`, dark `#292929`): Interactive row/card hover surface
- `--dui-surface-subtle` -> `--dsw-alias-bg-module-platform` (light `#f5f6f7`, dark `#2c2c2e`): Segmented rail, code inline background, subtle inset block
- `--dui-overlay` -> `--dsw-alias-button-elevated-fill` (light `#ffffff`, dark `#232324`): Dialog / popover surface
- `--dui-mask` -> `--dsw-alias-bg-mask-1` (light `rgba(15, 17, 21, 0.24)`, dark `rgba(0, 0, 0, 0.56)`): Modal backdrop scrim
- `--dui-ink` -> `--dsw-alias-label-primary` (light `#0f1115`, dark `#f9fafb`): Primary heading and body ink (zero pure #000000)
- `--dui-ink-2` -> `--dsw-alias-label-secondary` (light `#525860`, dark `#b8bfc9`): Secondary label and subtitle ink
- `--dui-ink-3` -> `--dsw-alias-label-tertiary` (light `#61666b`, dark `#9ca3af`): Muted metadata & timestamps (tabular-nums)
- `--dui-border` -> `--dsw-alias-border-l2` (light `rgba(15, 17, 21, 0.10)`, dark `rgba(255, 255, 255, 0.12)`): Primary 1px / hairline card & control stroke
- `--dui-border-subtle` -> `--dsw-alias-border-l1` (light `rgba(15, 17, 21, 0.06)`, dark `rgba(255, 255, 255, 0.07)`): List row dividers and table hairlines
- `--dui-border-strong` -> `--dsw-alias-border-l3` (light `rgba(15, 17, 21, 0.16)`, dark `rgba(255, 255, 255, 0.20)`): Focused / hovered input and button border
- `--dui-primary` -> `--dsw-alias-button-primary-fill` (light `#0f1115`, dark `#f9fafb`): Primary action CTA fill (DeepSeek host contrast ink button; blue accent in paper skin)
- `--dui-primary-hover` -> `--dsw-alias-button-primary-hover` (light `#2d3138`, dark `#ebedf2`): Primary action CTA hover fill
- `--dui-on-primary` -> `--dsw-alias-label-primary-inverted` (light `#ffffff`, dark `#0f1115`): Foreground ink inside primary button
- `--dui-accent` -> `--dsw-alias-state-business-primary` (light `#2d60d1`, dark `#7aaaff`): Running status, links, focus ring, DeepSeek brand signal
- `--dui-accent-soft` -> `--dsw-alias-state-business-tertiary` (light `#eaf1fe`, dark `#25334f`): Selected pill tint and running badge backing
- `--dui-success` -> `--dsw-alias-state-success-primary` (light `#167a3e`, dark `#4ed17e`): Connection ready, verified success
- `--dui-warn` -> `--dsw-alias-state-warn-label` (light `#9c5608`, dark `#f7ad31`): Waiting for user action / attention
- `--dui-danger` -> `--dsw-alias-state-error-primary` (light `#c81e1e`, dark `#f25a5a`): Error, destructive confirm, broken auth
- `--dui-done` -> `--dsw-alias-state-done-primary` (light `#6d28d9`, dark `#a78bfa`): Completed trajectory / resolved work
- `--dui-idle` -> `--dsw-alias-state-idle-primary` (light `#6b7280`, dark `#6b7280`): Quiet / paused / standby indicator
- `--dui-toast-bg` -> `--dsw-alias-toast-bg` (light `#24272d`, dark `#2e3138`): Floating feedback toast background
- `--dui-toast-ink` -> `--dsw-alias-toast-label` (light `#ffffff`, dark `#ffffff`): Toast foreground ink
- `--dui-toast-action` -> `--dsw-alias-toast-action` (light `#7aaaff`, dark `#8cb6ff`): Toast Undo action ink
- `--dui-code-bg` -> `--dsw-alias-markdown-code-block` (light `#f4f6f9`, dark `#1b1c1f`): Code block & snippet surface

## 20 Primitives (`registry/react/*.js` & `registry/dom/*.js`)
- `panel-shell` (shell): PanelShell — Flex root + owned scroll port + @container host
- `topbar` (shell): Topbar — Single-line window-drag chrome + frame clearance
- `section` (shell): Section, Divider — Direct semantic H2 heading (zero eyebrows) + hairline divider
- `colophon` (shell): Colophon — Quiet plugin version and repository footer
- `button` (controls): Button — 2-level specificity CTA + circular icon button + passiveState
- `segmented-control` (controls): SegmentedControl — Single-choice switcher replacing button walls
- `tabs` (controls): Tabs — ARIA tablist with Left/Right/Home/End keyboard navigation
- `switch` (controls): Switch — role="switch" + aria-checked + round corner-shape guard
- `input` (controls): Input, Textarea, SearchField — Accessible inputs with clear button and kbd hint
- `settings-row` (controls): SettingsRow — Horizontal setting row stacking cleanly under 420px
- `card` (surfaces): Card — Flat single-surface card (no nested card-in-card cages)
- `list-row` (surfaces): List, ListRow — Uniform scannable row with tabular-nums meta
- `status-indicator` (surfaces): StatusIndicator — 5-state dot + mandatory text label + pulse only on running
- `dialog` (surfaces): Dialog — Native top-layer <dialog> with Esc & backdrop dismiss
- `feedback` (surfaces): Toast, EmptyState, Skeleton — Single undo-capable feedback layer
- `action-card` (ai-workbench): ActionCard, countGraphemeUnits — Conversation turn-tail decision card with CJK folding
- `execution-trace` (ai-workbench): ExecutionTrace — Collapsible agent/tool execution chain
- `approval-banner` (ai-workbench): ApprovalBanner — Explicit reversibility & scope confirmation banner
- `code-snippet` (ai-workbench): CodeSnippet, KeyValueList, maskSecret — Host code font block, one-click copy, secret masking
- `tooltip` (ai-workbench): Tooltip, Kbd — Token-mapped tooltip and shortcut keycaps

## 4 Drop-In Slot Templates (`templates/*`)
- `main-workbench` (slot `main`): Full main-content plugin panel with Topbar, Tabs, List, Settings & Dialog
- `rightbar-inspector` (slot `sidebar.right.pane.tab`): Narrow 300-480px split-pane inspector with SegmentedControl & ExecutionTrace
- `action-card` (slot `actionCards`): Conversation turn-tail card registered via ctx.actionCards.register
- `settings-section` (slot `settings.section`): Host Settings section with Switch, SegmentedControl & masked secret

## CLI & Self-Check
- `npx @oxmumu3/dsh-ui init --prefix myp --flavor react`
- `npx @oxmumu3/dsh-ui add button card list-row dialog --prefix myp`
- `npx @oxmumu3/dsh-ui template main-workbench ./my-plugin --prefix myp`
- `npx @oxmumu3/dsh-ui check ./my-plugin` (catches private host imports, raw hex, `@media` width queries, `transition: all`, missing `corner-shape: round`, iframes, decorative slop)
