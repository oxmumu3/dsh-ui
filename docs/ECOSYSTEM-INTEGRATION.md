# DeepSeek Harness Creator Mode Trinity — Integration Plan

`@oxmumu3/dsh-ui` is designed to stay clean and focused as a **standalone open-source UI library** while cross-linking cleanly with the rest of the DeepSeek Harness creator ecosystem:

1. **Before Building — Discovery (`dsh-plugin-finder` / 发现好插件)**
   - Search existing community & official plugins first before building a duplicate from scratch.
2. **Host & Runtime Reliability (`oxmumu3/dsh-plugin-lessons` / DSH 插件经验库)**
   - Keep `QUICK.md` (`~9 KB` text pitfall lookup) lightweight and focused on Cordis slots, tool schemas, lifecycle effects, and host packaging rules.
   - Recommended **1 new `[好做法]` entry** in `dsh-plugin-lessons` once `dsh-ui` is published:
     - *Title*: `做带界面的插件时，从 dsh-ui 拷贝宿主原生原语而非手写裸样式`
     - *Links directly to*: `https://raw.githubusercontent.com/oxmumu3/dsh-ui/main/QUICK-UI.md`
3. **Visual & UX Craft Floor (`oxmumu3/dsh-ui` + `ui-deslop`)**
   - `QUICK-UI.md` (`~8.1 KB`) gives Creator Mode instant guardrails (`--dsw-alias-*`, Host React, `@container`, `corner-shape: round`).
   - `dsh-ui check` (and cross-stack `ui-deslop`) verifies zero raw hexes, zero forbidden host imports, and zero AI slop before packaging.
