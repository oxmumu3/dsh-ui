# Settings Section Starter (`DESIGN.md`)

- **Surface Mode**: `Operate` (`settings.section` integration).
- **Token Lock**: Flat flush Card + SettingsRow + masked secret suffix only.

```json design-guard
{
  "tokenFiles": ["tokens/dsh-tokens.css"],
  "forbidRawHex": { "enabled": true, "excludeFiles": ["DESIGN.md"] }
}
```
