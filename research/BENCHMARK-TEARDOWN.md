# Benchmark Teardown & Clean-Room Architecture Decisions (`dsh-ui` v1.0.0)

> Audited from primary-source shallow clones outside iCloud (`Zero Source Copied`, clean-room implementation) combined with forensic inspection of DeepSeek Harness `0.2.3-alpha.2` (`@deepseek-ai/dsh-client-ui-theme`, `@deepseek-ai/dsh-client-ui-layout`, `@deepseek-ai/dsh-client-ui-action-cards`, and `dsh-doc/references/practices.md`).

---

## 1. Audited Open-Source Benchmarks (7 Repos, MIT / Apache-2.0)

| Repository | SHA | License | What We Absorbed Clean-Room ("骨") | What We Explicitly Rejected ("皮 / 重包") |
| :--- | :---: | :---: | :--- | :--- |
| **`google-gemini/demolab`** (`skills/gemini-frontend-design`) | `482f4ef` | `Apache-2.0` | Strict 3-size body hierarchy; zero `< 13px` fold clutter (except intentional compact tokens); **no pre-heading eyebrows or decorative chips/badges**; **non-button selection controls** (`SegmentedControl`, `Tabs`, `Switch`); explicit CSS transition properties; content-first layout instead of hero banners inside tools | Marketing hero art-direction & Web font `<link>` recipes (DSH plugins inherit host fonts `--dsw-font-family` and live inside Workbench slots) |
| **`openai/apps-sdk-ui`** | `0f00143` | `MIT` | Clean separation between semantic variables (`--color-*`) and component tokens (`--button-*`) for host-embedded UI surfaces; compact AI card patterns (`EmptyMessage`, `CodeBlock`, `SegmentedControl`, `Indicator`) | Tailwind v4 PostCSS build chain (`tailwind-utilities.css`), bundler CSS-modules requirement, OpenAI visual branding |
| **`ant-design/ant-design`** (`components/theme`) | `73c2238` | `MIT` | Three-tier token architecture (**Seed -> Map/Host Bridge -> Alias/Semantic**); clear Chinese/Latin typography baseline, `tabular-nums` alignment, and explicit `comfortable` vs `compact` density scaling | Heavy runtime `@ant-design/cssinjs` engine and enterprise ERP form-heavy visual chrome |
| **`ant-design/x`** | `e2afa74` | `MIT` | Pragmatic AI-workbench primitives & compound APIs: `ThoughtChain` (collapsible tool/reasoning steps -> our `ExecutionTrace`), `Actions`, `Prompts`, and crisp streaming/thinking state clarity | Full chat-thread & `Sender` composer duplication inside plugin main panels (violates DSH `no-chat-input-in-main-panel`) |
| **`mui/base-ui`** | `ddfc99a` | `MIT` | Rigorous accessible headless/behavior mechanics: `role="switch"` + `aria-checked`, roving `tabindex` on `Tabs` / `SegmentedControl`, native top-layer focus/escape discipline on `Dialog` | Massive multi-package TS monorepo & custom React DOM ref infrastructure incompatible with zero-build `require('react')` plugins |
| **`microsoft/vscode-webview-ui-toolkit`** | `6683e64` | `MIT` | Host-variable bridge discipline (`--vscode-*` -> `--dsw-alias-*`) with standalone fallback defaults (`--fake-host-token` awareness) and crisp host workbench integration notes | Deprecated Web Components / FAST Element runtime and VS Code-specific shadow-DOM styling |
| **`vercel/ai-elements`** | `6a8870c` | `Apache-2.0` | Modern `shadcn`-style source-copy developer ergonomics (`registry.json` + targeted CLI add flow) tailored to AI interfaces | Next.js / Tailwind-only assumptions and JSX build dependency (would break zero-build Creator Mode JS plugins) |

---

## 2. Why Generic UI Libraries Break Inside DeepSeek Harness (`0.2.3-alpha.2`)

1. **Private Host UI Packages Are Off-Limits**: DSH host docs explicitly forbid `require('@deepseek-ai/dsh-client-ui-primitives')` or importing other `@deepseek-ai/dsh-client-ui-*` modules because breaking changes crash the entire slot (`slot entry crashed in '<slot>'`).
2. **Duplicate React Crash**: Plugins MUST NOT bundle their own `react` / `react-dom`; they consume `const React = require('react')` inside `window.__ModuleLoader__.load(...)`.
3. **Zero-Build Creator Mode Reality**: Most AI-generated DSH plugins author plain ESM/CommonJS `client.js` using `React.createElement` without JSX transpilation, Webpack, or Tailwind CSS. Any JSX-only or Tailwind-only kit excludes Creator Mode.
4. **The `@container` Split-Pane Geometry Trap**: DSH host dynamically opens a persistent right sidebar (`300px` floor / `45%` default) and collapses left rail (`< 1024px`). `@media (max-width: ...)` measures the *electron window*, not the *slot panel*, causing catastrophic card squishing. Plugins must use `container-type: inline-size` + `@container`.
5. **The `0.2.3+` `corner-shape: superellipse(1.5)` Squircle Gotcha**: DSH host applies `*, *::before, *::after { corner-shape: superellipse(1.5); }` globally via `@supports`. Any circular indicator dot (`border-radius: 50%`), icon button, or pill switch (`999px`) without an explicit **`corner-shape: round`** warps into a squared-off octagon!
6. **Host Window Clearances & Font Scaling**: Plugins mounting top-level main panels must respect `--dsh-frame-leading-clearance` (macOS traffic lights), `--dsh-frame-top-clearance`, `--dsh-frame-overlay-top`, `--dsh-content-font-size` (`10–22px`, default `14px`), `--dsh-hairline-width`, and `html[data-input-modality="pointer"]` focus visibility.
7. **2-Level Button Specificity**: DSH resets or host sibling styles frequently zero out `button { padding: 0; }`. Component button rules must use `.dui-btn.dui-btn--base` (2-class specificity) to preserve geometry.
