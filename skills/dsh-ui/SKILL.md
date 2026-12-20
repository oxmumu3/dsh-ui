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

1. Run the local CLI from the repo with `node bin/dsh-ui.mjs` or use the locally installed `dsh-ui` bin. Read QUICK-UI.md and run `dsh-ui context inspector --slot main` for task constraints and actual exports. Substitute the desired slot.
2. In an existing project use `dsh-ui init --prefix demo --flavor dom` then `dsh-ui add execution-trace`. For a fresh plugin preview `dsh-ui template main-workbench ./sample --dry-run` first. Preserve edits and inspect `dsh-ui update` before applying.
3. Validate the action, target, consequence, pending and unconfirmed states. Re-read the operation ID and target value before reporting success. Never retry an uncertain write or invent undo.
4. Run `dsh-ui check ./sample`. For a reviewed and trusted local HTML fixture, run zero-config `dsh-ui scan index.html --trust` (layouts/dark-light/contrast/names/errors) and `dsh-ui audit case.json --trust` (interactive assertions) from a project with Playwright installed. Never execute unknown code. Preserve the case hash and reproduce the failed step before and after a minimal fix.
5. For a generated template, read its DESIGN.md. Review local code, build with `node ./sample/prepare.mjs`, then run `npx --no-install dsh-ui audit ./sample/case.json --trust` from the parent with the pinned dev tools. Check the build digest against clientHash and each row's client.js resource. The upstream docs/inspector.case.json only tests the demo. Adapt assertions to real business effects. In audit/2, text matches exactly after trimming, value checks raw form values, and count measures rendered matches.
6. Report static, browser and exact desktop results separately. Do not count missing checks as passes. Example storage is scoped to a demo, not an authorization mechanism.
