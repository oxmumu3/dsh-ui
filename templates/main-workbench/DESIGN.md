# Main Workbench Starter (`DESIGN.md`)

- **Surface Mode**: `Operate` (Calm DSH host workbench, inherit `--dsw-alias-*`).
- **Token Lock**: Copy `dsh-tokens.css` + `dsh-ui.css` via `dsh-ui init`. Zero raw hex in `client.js`.
- **Layout**: `container-type: inline-size` on `.dui-panel`, single scroll port on `.dui-panel-scroll`.

```json design-guard
{
  "tokenFiles": ["tokens/dsh-tokens.css"],
  "forbidRawHex": {
    "enabled": true,
    "excludeFiles": ["DESIGN.md"]
  }
}
```
