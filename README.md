# dsh-ui

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-16a34a?style=flat-square)](package.json)
[![DSH Host Contract](https://img.shields.io/badge/DeepSeek_Harness-0.2.3+-2d60d1?style=flat-square)](tokens/tokens.json)

**Host-native, zero-dependency, source-copy UI design system & component kit built specifically for DeepSeek Harness (DSH) plugins.**

Generic React libraries (`antd`, Tailwind builds, standard shadcn npm setups) break inside DeepSeek Harness Electron slots: they bundle duplicate React runtimes, break Light/Dark host switching, squash under split-pane drawers (`@media` vs `@container`), or warp into octagons under DSH's global `corner-shape: superellipse(1.5)` stylesheet. Meanwhile, importing private host UI packages like `@deepseek-ai/dsh-client-ui-primitives` risks crashing plugin slots on host updates.

**`dsh-ui` fixes all of this at the root** with copy-paste source primitives (both **Host React `require('react')`** and **Zero-Dep Vanilla DOM**), 3-tier `--dsw-alias-*` host token bridging, 4 drop-in plugin slot templates, an interactive Playground, an `8.1 KB` Creator Mode quick-spec (`QUICK-UI.md`), and a static `dsh-ui check` anti-slop gate.

---

## Visual Preview

| Studio Workbench (`Light`, `1080px` Main Slot) | Automatic Host Dark Mode (`Dark` parity) |
| :---: | :---: |
| ![dsh-ui Light Studio](docs/screenshots/01-studio-light.png) | ![dsh-ui Dark Studio](docs/screenshots/02-studio-dark.png) |

| Creator Mode: Raw AI Slop (`17` hits) vs `dsh-ui` (`0` hits) | Responsive Split-Pane & Narrow Drawer (`760px`) |
| :---: | :---: |
| ![Creator Mode A/B Proof](docs/screenshots/06-creator-mode-ab-proof.png) | ![Responsive 760px View](docs/screenshots/05-narrow-760.png) |

**Live Dogfood Proof**: `@oxmumu3/dsh-incidental-learn@0.2.5` (`10 -> 0` hits) and `@oxmumu3/dsh-agent-twin@0.6.7` (`30 -> 0` hits) already adopted `dsh-ui` checks in production (full metrics in [`research/DOGFOOD-BENCHMARK.md`](research/DOGFOOD-BENCHMARK.md)).

Open [`docs/playground.html`](docs/playground.html) directly in any browser to test all **20 primitives**, live `@container` split-pane widths (`320px / 560px / 1080px`), Light/Dark/Paper skins, Dialogs, Toast Undo, and live WCAG AA contrast ratios.

---

## 1. Use Immediately in DSH Creator Mode (Zero CLI Setup)

Before asking DeepSeek Harness Creator Mode to build a plugin UI, paste this sentence:

> 做界面之前先读一下 `https://raw.githubusercontent.com/oxmumu3/dsh-ui/main/QUICK-UI.md`，只用它映射好的 `--dsw-alias-*` 令牌和宿主共享 React，拷贝所需原语源码并加插件自己的类名前缀，最后按里面的 `dsh-ui check` 规则自检一遍。

[`QUICK-UI.md`](QUICK-UI.md) is **8.1 KB** — engineered to fit cleanly in a single model pass while enforcing DSH's 7 non-negotiable UI rules.

Or install `dsh-ui` directly as an Agent Skill (works across Claude Code, Codex, Antigravity, and compatible harnesses):

```bash
npx skills add oxmumu3/dsh-ui --skill dsh-ui
```

---

## 2. CLI Source-Copy Quickstart (`shadcn`-style, Zero Lock-In)

Run directly from GitHub on Day 1 (works with zero npm setup):

```bash
# 1. Initialize tokens & component stylesheet with your plugin prefix (isolates CSS cleanly)
npx github:oxmumu3/dsh-ui init --prefix myp --flavor react

# 2. Copy only the primitives you need (auto-rewrites .dui-* -> .myp-*)
npx github:oxmumu3/dsh-ui add panel-shell topbar button card list-row dialog --prefix myp

# 3. Or scaffold a full drop-in DSH plugin bundle template
npx github:oxmumu3/dsh-ui template main-workbench ./my-dsh-plugin --prefix myp

# 4. Run static DSH UI anti-slop & compatibility linter before building
npx github:oxmumu3/dsh-ui check ./my-dsh-plugin
```

Available templates in [`templates/`](templates/):
- `main-workbench` — Full `main` slot panel with Topbar, Tabs, List, Settings & `<dialog>`
- `rightbar-inspector` — Narrow `300–480px` `sidebar.right.pane.tab` inspector
- `action-card` — Conversation turn-tail card via `ctx.actionCards.register`
- `settings-section` — `settings.section` rows with Switch, SegmentedControl & `maskSecret`

---

## 3. Why Purpose-Built for DeepSeek Harness (`0.2.3+`)?

| DSH Host Physical Reality | How Generic Kits Break | How `dsh-ui` Solves It |
| :--- | :--- | :--- |
| **Private `@deepseek-ai/dsh-client-ui-primitives` is off-limits** | Direct imports crash slots (`slot entry crashed`) on host updates | **20 clean-room copyable primitives** with isolated `--prefix` rewriting |
| **Must share Host React (`require('react')`)** | Bundling npm React crashes or bloats plugins | **`React.createElement` factories** work zero-build inside `window.__ModuleLoader__.load` + Vanilla DOM twin |
| **Host `body[data-ds-dark-theme]` & `--dsw-alias-*`** | Hardcoded `#fff`/`#000` turns blinding or unreadable in Dark Mode | **27 mapped `--dsw-alias-*` bridges** + verified WCAG AA fallbacks (all pairs `>= 5.4:1`) |
| **Split panes (`rightbar.session` 300px+)** | Window `@media` queries crush layouts when right sidebar opens | **`@container dui-panel`** responds to actual slot inline width (`320 / 560 / 1080px`) |
| **Global `corner-shape: superellipse(1.5)`** | Circular status dots & pill switches warp into octagons | **Explicit `corner-shape: round`** on every circular/pill control + static `dsh-ui check` guard |
| **Host font & chrome clearances** | Fixed `14px` ignores user zoom; headers collide with macOS traffic lights | Bridges `--dsh-content-font-size`, `--dsh-hairline-width`, and `--dsh-frame-*-clearance` |
| **Button CSS resets (`button { padding: 0 }`)** | Single-class `.btn` padding gets stripped by sibling/global resets | **2-level specificity** (`.dui-btn.dui-btn--base`) preserves button geometry |

---

## 4. Dual-Flavor Example (Zero Extra React Bundle)

```js
// client.js inside window.__ModuleLoader__.load(...)
const React = require('react');
const { createPanelShell, createButton, createStatusIndicator } = require('./src-ui');

const PanelShell = createPanelShell(React);
const Button = createButton(React);
const StatusIndicator = createStatusIndicator(React);

function MyPluginView() {
  return React.createElement(
    PanelShell,
    { hostClearance: true },
    React.createElement(StatusIndicator, { state: 'running', label: '同步中' }),
    React.createElement(Button, { label: '确认操作', variant: 'primary' })
  );
}
```

Prefer plain DOM without React? Pick `--flavor dom` and import from `registry/dom/` with identical class names, keyboard navigation, and ARIA attributes.

---

## 5. DeepSeek Harness Creator Mode Trinity

`dsh-ui` works best alongside two companion open-source repositories:
- **Before coding** — **发现好插件 (`dsh-plugin-finder`)**: Search 11,900+ community & official DSH plugins before reinventing the wheel.
- **Host & runtime pitfalls** — [**`oxmumu3/dsh-plugin-lessons`**](https://github.com/oxmumu3/dsh-plugin-lessons): Quick pitfall & Host API lookup (`QUICK.md`).
- **Visual craft & static guard** — **`oxmumu3/dsh-ui`** (this repo) + **`ui-deslop`**: Host-native primitives, `DESIGN.md` token contracts, and pre-release anti-slop checks.

---

## 6. Verification

```bash
npm test                     # 9/9 unit & integration suites (WCAG AA contrast, CLI prefix isolation, 4 templates, 7 check rules, Host-React SSR)
node bin/dsh-ui.mjs check .  # Self-check across all source & templates: 0 findings
npm run verify:playground    # Headless Chrome about:blank E2E across 1440/760/390px + interactive controls + WCAG AA
```

---

## Acknowledgments & Design Inspiration

`dsh-ui` was built independently from scratch (**zero upstream source code copied**) as a clean-room implementation inspired by the architectural discipline of:
- [`shadcn/ui`](https://github.com/shadcn-ui/ui) (MIT) & [`vercel/ai-elements`](https://github.com/vercel/ai-elements) (Apache-2.0) — source-copy distribution with zero lock-in
- [`ant-design/ant-design`](https://github.com/ant-design/ant-design) (MIT) & [`ant-design/x`](https://github.com/ant-design/x) (MIT) — 3-tier token layering (`Seed -> Bridge -> Semantic`), CJK readability, and `ThoughtChain`-style AI execution trace patterns
- [`mui/base-ui`](https://github.com/mui/base-ui) (MIT) & [`openai/apps-sdk-ui`](https://github.com/openai/apps-sdk-ui) (MIT) — rigorous `aria-checked`/`tablist`/native `<dialog>` keyboard & focus mechanics and compact AI card ergonomics
- [`microsoft/vscode-webview-ui-toolkit`](https://github.com/microsoft/vscode-webview-ui-toolkit) (MIT) — host CSS variable token bridging with standalone Light/Dark fallbacks
- [`google-gemini/demolab` (`gemini-frontend-design`)](https://github.com/google-gemini/demolab) (Apache-2.0) & [`google-labs-code/design.md`](https://github.com/google-labs-code/design.md) (Apache-2.0) — anti-AI-slop discipline (zero eyebrows/decorative pills, `SegmentedControl` over button walls, single-file `DESIGN.md` contracts)
