# dsh-ui Design Contract (`DESIGN.md`)

> Self-dogfooded design contract for `@oxmumu3/dsh-ui` (`tokens/`, `styles/`, `registry/`, `templates/`, `docs/playground.html`).

## 1. Visual Identity & Surface Mode
- **Surface Mode**: `Operate` (Quiet DeepSeek engineering workbench). Zero gradients, zero marketing hero banners, zero uppercase eyebrow kickers, zero nested card-in-card cages.
- **Color Budget**: `< 3%` chromatic ink; neutral surface hierarchy carries layout (`--dsw-alias-bg-base`, `--dsw-alias-card-fill`); `--dsw-alias-state-business-primary` reserved for active running state, links, switches, and keyboard focus rings.

## 2. Locked Token Contract (`No Raw Hex Outside tokens/`)
- **Single Source**: `tokens/dsh-tokens.css` + `tokens/tokens.json`.
- **Forbidden Outside Token Files**: Raw hex colors (except CSS `var(--token, #hex)` fallbacks), `require('@deepseek-ai/dsh-client-ui-primitives')`, `@media (max|min-width)` inside plugin UI panels, `transition: all`, and circular pills missing `corner-shape: round`.

## 3. Approved Primitives & Verification
- **20 Dual-Flavor Primitives**: `PanelShell`, `Topbar`, `Section`/`Divider`, `Colophon`, `Button`, `SegmentedControl`, `Tabs`, `Switch`, `Input`/`Textarea`/`SearchField`, `SettingsRow`, `Card`, `List`/`ListRow`, `StatusIndicator`, `Dialog`, `Toast`/`EmptyState`/`Skeleton`, `ActionCard`, `ExecutionTrace`, `ApprovalBanner`, `CodeSnippet`/`KeyValueList`, `Tooltip`/`Kbd`.
- **Verification**: `npm test` + `node bin/dsh-ui.mjs check .` (`0` hits) + `node scripts/verify-playground.mjs` (Chrome `about:blank` AA contrast & `0` overflow).

```json design-guard
{
  "tokenFiles": ["tokens/dsh-tokens.css", "tokens/tokens.json"],
  "forbidRawHex": {
    "enabled": true,
    "excludeFiles": ["DESIGN.md", "docs/playground.html"]
  }
}
```
