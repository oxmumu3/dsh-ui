# Action Card Starter (`DESIGN.md`)

- **Surface Mode**: `Operate` (Inline conversation turn-tail card via `ctx.actionCards.register`).
- **Token Lock**: Inherit `--dsw-alias-card-fill` via `dsh-tokens.css`, always render `fallback` on invalid details.

```json design-guard
{
  "tokenFiles": ["tokens/dsh-tokens.css"],
  "forbidRawHex": { "enabled": true, "excludeFiles": ["DESIGN.md"] }
}
```
