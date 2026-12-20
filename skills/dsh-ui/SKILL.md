---
name: dsh-ui
description: Design, subtract, build, and adversarially verify host-native plugin journeys for DeepSeek Harness (DSH) using @oxmumu3/dsh-ui 2.7 source-copy visual & headless journey primitives, --dsw-alias-* tokens, dsh-ui/journey/1 subtraction contracts, and audit/3 fault/reload verification.
license: MIT
---

# DeepSeek Harness Plugin UI & Journey Skill (`dsh-ui` 2.7)

Use this skill whenever designing, building, refactoring, or auditing a plugin interface and end-to-end user journey for DeepSeek Harness (Node `>= 22.13`, Electron or Web GUI).

## 1. Pre-UI Journey Subtraction Rules (Decide Before Writing UI Code)

1. **Inherit Host Context First**: Reuse theme, locale, active workspace, and session facts already present in DSH. Never re-ask known context or open to a blank screen / empty setup wall (`firstOpen: "real-or-labeled-sample"`).
2. **Match Commitment Asymmetry**:
   - `local-reversible` (reading triage, filters, local marks): **0 confirm `<dialog>`s, 0 Save buttons**; act directly with deterministic keyboard focus handoff (`CollectionFocus`).
   - `staged-config` (settings, preferences): dirty draft isolated from committed state; close/`Escape` never silently applies; confirm `"已保存"` only after authoritative store readback (`DraftStore`).
   - `session-handoff` (prefilling chat / opening sessions): `prefilled ≠ executed`; check and preserve existing unsent native input drafts; isolate background read-poll errors from mutation errors (`SessionHandoff`).
   - `external-side-effect` (sending messages, webhooks, package mutations): show explicit target/scope/consequence before commit; lock in-flight submits; freeze blind retry into read-only reconcile on `unknown(opId)` lost receipts (`TransactionGate`); drop late `v1` callbacks after `stop()` or `v2` edits (`RevisionController`).

## 2. Non-Negotiable DSH Visual & Host Rules

1. **Zero Private Host UI Imports**: Never `require` or `import` `@deepseek-ai/dsh-client-ui-*` (`primitives`, `layout`, `action-cards`, `sidebar`, `chat`, `settings`, `theme`). Copy clean-room source primitives under your plugin prefix (`dsh-ui init --prefix myp`).
2. **Share Host React**: Call `const React = require('react');` inside `window.__ModuleLoader__.load(...)`. Never put `react` or `react-dom` in `package.json` `dependencies`.
3. **Token-Locked Light & Dark Parity**: Reference `--dsw-alias-*` / `--dui-*` tokens (`tokens/dsh-tokens.css`). Zero raw `#hex`, `rgb()`, or `hsl()` colors outside token files.
4. **Split-Pane `@container` Responsiveness**: Set `container-type: inline-size` on the panel root and use `@container (max-width: 640px)` / `@container (max-width: 420px)` — never `@media (...-width)`.
5. **DSH `0.2.3+` Squircle Pill Guard**: Pair `border-radius: 50%` or `999px` with `corner-shape: round;`.
6. **2-Level Button Specificity & Owned Scroll**: Use 2-class button specificity (`.myp-btn.myp-btn--base`), own your `main` panel scroll port (`overflow-y: auto`), and never embed pages in `<iframe>`.
7. **Calm AI Workbench Aesthetics**: Start sections with semantic `<h2>` headings (zero uppercase eyebrow kickers or fake `LIVE` badges) and use native `<dialog closedby="any">`.

## 3. Fast Deterministic Workflow

1. Inspect task subtraction & slot guidance first:
   - `npx --no-install dsh-ui context --archetype <triage|config|co-creation|handoff|external-effect> --slot <slot>`
   - `npx --no-install dsh-ui journey --slot <slot> --commitment <level> --out ./journey.json`
2. Scaffold or add source-copy primitives:
   - Existing project: `npx --no-install dsh-ui init --prefix myp --flavor react` then `npx --no-install dsh-ui add button list-row journey`.
   - New starter: `npx --no-install dsh-ui template rightbar-inspector ./sample` (supports `dsh-ui add` inside the template and custom `"entry"` in `dsh-ui.config.json`).
3. Verify across all 3 local tiers (only pass `--trust` on reviewed local code):
   - Static (`<50ms`): `npx --no-install dsh-ui check ./sample` (fixes all line-level `findings[].fix` hints).
   - Zero-config layout/a11y/Dark scan: `npx --no-install dsh-ui scan ./sample/preview.html --trust` (`review[]` advisories exit `0`; contrast/overflow/unlabeled inputs exit `1`).
   - Interactive + black-box fault/reload audit: `node ./sample/prepare.mjs && npx --no-install dsh-ui audit ./sample/case.json --trust` (verifies `clientHash`, `565px` short-pane anti-blind-commit, post-key focus continuity, cold `reload` durability, `write-error`, `lost-receipt`, and stale-receipt fences).
4. Report static, local browser (`scan`/`audit`), live LLM NLU, and signed Desktop Electron host verification **separately** — never claim unexecuted tiers as tested.
