---
name: dsh-ui
description: Design and build host-native, anti-slop plugin UIs for DeepSeek Harness (DSH) using @oxmumu3/dsh-ui source-copy primitives, --dsw-alias-* tokens, shared Host React, @container split-pane queries, and corner-shape round guards.
license: MIT
---

# DeepSeek Harness Plugin UI Skill (`dsh-ui`)

Use this skill whenever building, redesigning, or auditing a plugin interface for DeepSeek Harness (Electron or Web GUI).

## Non-Negotiable DSH Rules

1. **Zero Private Host UI Imports**: Never `require('@deepseek-ai/dsh-client-ui-primitives')` or import `@deepseek-ai/dsh-client-ui-*` UI modules. Copy clean-room source primitives into your plugin and isolate classes under your plugin prefix (e.g. `npx @oxmumu3/dsh-ui init --prefix myp`).
2. **Share Host React**: Use `const React = require('react'); const h = React.createElement;` inside `window.__ModuleLoader__.load(...)`. Never bundle duplicate `react` or `react-dom`.
3. **Token-Locked Light & Dark Parity**: Reference `--dsw-alias-*` via `tokens/dsh-tokens.css` (handles `body[data-ds-dark-theme]` and `[data-theme="dark"]` automatically). Zero raw `#hex` colors outside token files.
4. **Split-Pane `@container` Responsiveness**: Place `container-type: inline-size` on the panel root and adapt layouts with `@container (max-width: 640px)` / `@container (max-width: 420px)` — never window `@media (max-width)` queries.
5. **DSH `0.2.3+` Squircle Pill Guard**: DSH applies `corner-shape: superellipse(1.5)` globally. Always pair `border-radius: 50%` or `999px` on dots, icon buttons, and switches with `corner-shape: round;`.
6. **2-Level Button Specificity & Owned Scroll**: Style buttons with two classes (e.g. `.myp-btn.myp-btn--base`) so global resets do not strip padding; keep `flex: 1 1 auto; overflow-y: auto` on your own panel scroll port and zero `<iframe>` pages.
7. **Calm AI Workbench Aesthetics**: Start sections with direct `<h2>` headings (zero uppercase eyebrow kickers or decorative pills), prefer `SegmentedControl` over button walls, reserve status pulse animations strictly for active `running` items with visible text labels, and use native `<dialog>`.

## Fast Workflow

1. Read `QUICK-UI.md` for token mappings and the 20 available React + Vanilla DOM primitives (`registry/react/`, `registry/dom/`).
2. Scaffold or add only what the plugin needs:
   ```bash
   npx @oxmumu3/dsh-ui init --prefix <prefix> --flavor react
   npx @oxmumu3/dsh-ui add panel-shell topbar button card list-row dialog --prefix <prefix>
   ```
3. Before packaging or shipping, run static verification:
   ```bash
   npx @oxmumu3/dsh-ui check .
   ```
