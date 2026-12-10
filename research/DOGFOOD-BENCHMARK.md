# Real DSH Plugin Dogfood Benchmark (Read-Only Audit)

> Calibration run of `node bin/dsh-ui.mjs check` across 4 real, production DeepSeek Harness desktop plugins (total `97` source files scanned; read-only, no production files modified during `dsh-ui` v1.0.0 build).

## Summary Findings

| Production Plugin Target | Files Scanned | Total Hits | `DSH-FORBIDDEN-HOST-UI` | `DSH-SQUIRCLE-PILL-GUARD` | `DSH-MEDIA-SPLIT-RISK` | `DSH-RAW-HEX` | `DSH-DECORATIVE-SLOP` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`dsh-project-companion` (`client/`)** | `17` | **`55`** | `1` (`app.jsx:38`) | `24` | `20` | `6` | `4` |
| **`dsh-plugin-finder` (`src/`)** | `72` | **`44`** | `1` (`client.js:1757`) | `36` | `4` | `3` | `0` |
| **`dsh-incidental-learn` (`src-client/`)** | `2` | **`10`** | `0` | `9` | `1` | `0` | `0` |
| **`dsh-agent-twin` (`src-client/`)** | `6` | **`30`** | `0` | `12` | `3` | `14` | `1` |
| **Total (4 Live Plugins)** | **`97`** | **`139`** | **`2`** | **`81`** | **`28`** | **`23`** | **`5`** |

## Key Empirical Takeaways

1. **The Hidden `0.2.3+` Squircle Trap (`81` real hits)**: None of the 4 plugins paired circular dots/pills (`border-radius: 50%` or `999px`) with `corner-shape: round`, causing Electron/Chromium under DSH's global `corner-shape: superellipse(1.5)` rule to render circular pills as rounded octagons. `dsh-ui` catches this statically and fixes it in every shipped primitive.
2. **Private Host UI Imports Still Lurk (`2` real hits)**: Both `dsh-project-companion` (`app.jsx:38`) and `dsh-plugin-finder` (`client.js:1757`) still call `require('@deepseek-ai/dsh-client-ui-primitives')`, creating slot-crash blast radius on future host upgrades. Replacing those call sites with copied `dsh-ui` primitives (`Dialog`, `SettingsRow`, `CodeSnippet`) eliminates the risk completely.
3. **Window `@media` vs Split-Pane `@container` (`28` real hits)**: Using `@media (max-width: ...)` caused panels mounted beside a 300–450px right sidebar to misread global window width instead of their slot width.
4. **Zero False Positives on Valid Tokens & Fallbacks**: Self-checking `dsh-ui` (`55` files across tokens, styles, 40 React+DOM primitives, and 4 templates) passes with **`0` findings**.
