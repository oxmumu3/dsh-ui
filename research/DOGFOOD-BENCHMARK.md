# Real DSH Plugin Dogfood Benchmark & Live Migrations

> Real-world empirical validation of `@oxmumu3/dsh-ui` v1.0.0 across 4 live DeepSeek Harness plugins (`97` source files), including **2 full end-to-end production migrations** (`0 -> 0` regressions, shipped via GitHub Actions OIDC).

## 1. Live Migrated Plugins (Before -> After `dsh-ui check`)

| Production Plugin | Release Shipped | `Before` Hits | `After` Hits | Exact Fixes Applied |
| :--- | :--- | :---: | :---: | :--- |
| **`@oxmumu3/dsh-incidental-learn`** | **`0.2.5`** (OIDC) | **`10`** | **`0`** | Added `corner-shape: round` to all 9 circular/pill controls; migrated dialog `@media (max-width:580px)` to `@container ilpdlg (max-width:540px)` (`16/16` tests + `0` `ui-deslop --design` hits) |
| **`@oxmumu3/dsh-agent-twin`** | **`0.6.7`** (OIDC) | **`30`** | **`0`** | Added DSH `body[data-ds-dark-theme]` parity; replaced 14 raw hexes with semantic tokens; added `corner-shape: round` to 12 circular/pill rules; removed `.eyebrow`; migrated 3 `@media` queries to `@container` (`18/18` lobby/v62 + 8 suites green) |

## 2. Read-Only Baseline Audit Across Additional Live DSH Plugins

| Production Plugin Target | Files Scanned | Total Hits | `DSH-FORBIDDEN-HOST-UI` | `DSH-SQUIRCLE-PILL-GUARD` | `DSH-MEDIA-SPLIT-RISK` | `DSH-RAW-HEX` | `DSH-DECORATIVE-SLOP` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`dsh-project-companion` (`client/`)** | `17` | **`55`** | `1` (`app.jsx:38`) | `24` | `20` | `6` | `4` |
| **`dsh-plugin-finder` (`src/`)** | `72` | **`44`** | `1` (`client.js:1757`) | `36` | `4` | `3` | `0` |

## 3. Creator Mode Prompt A/B Proof (`examples/creator-mode-ab/`)

- Same prompt ([`PROMPT.md`](../examples/creator-mode-ab/PROMPT.md)) evaluated under DSH `0.2.3+` Dark Mode (`body[data-ds-dark-theme]` + global `corner-shape: superellipse(1.5)`):
  - **`before-raw`** (without `QUICK-UI.md` / `dsh-ui`): **`17` `dsh-ui check` findings** (blinding light gradient inside dark mode, uppercase eyebrow + 3 decorative badges, 4-button filter wall, `@media` width query, unguarded circular pill/dot).
  - **`after-dsh-ui`** (built with `QUICK-UI.md` + `dsh-ui`): **`0` `dsh-ui check` findings** (`--dsw-alias-*` dark parity, `SegmentedControl`, circular `corner-shape: round`, `@container rscpanel`).
  - Side-by-side capture: [`docs/screenshots/06-creator-mode-ab-proof.png`](../docs/screenshots/06-creator-mode-ab-proof.png).
