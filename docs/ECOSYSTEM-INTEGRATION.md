# 创造模式与独立插件接入

## 在创造模式里直接提需求

[发现好插件](https://github.com/oxmumu3/dsh-plugin-finder/releases) 提供按槽位取用原语和静态检查。安装方式：

1. 在 DeepSeek Harness 新建会话，点顶部「标准模式」下拉，切到「创造模式」。
2. 复制下面这句话发给 Agent，弹出授权时点「允许」：
```text
请通过插件管理器，从 npm 官方源安装并启用 @oxmumu3/dsh-plugin-finder@latest。完成后请核对版本和启用状态，再带我打开左侧「发现好插件」。
```
（也可以在「插件 -> 添加插件」直接填入 `@oxmumu3/dsh-plugin-finder@latest` 安装并启用。）

开启「创造模式经验」后，在创造模式里直接描述任务（例如：「帮我做个右栏阅读清单，能筛选未读、按回车标记已读，窄窗口里也能用，重开后还记得读到哪」）。纯后台插件跳过界面流程。

### `Finder` ↔ `dsh-ui` 解耦接缝约定（`@oxmumu3/dsh-ui/static-core`）

为保证「发现好插件」与 `dsh-ui` 可以按各自节奏独立发版、且绝不在用户运行中的桌面宿主内启动无头 Chromium：

1. **纯内存零 `fs` 核心（`@oxmumu3/dsh-ui/static-core`）**：导出 `checkSource(normRel, text, opts)`、`checkPackageJson(pkg, file)`、`validateJourney(journey, file)`、`rewritePrefix(text, prefix)`、`SKIP_DIRS` 与 `SCAN_EXTS`。`Finder` 的离线同步脚本可直接引用或打包该纯函数模块，无需再对 `bin/dsh-ui.mjs` 做字符串切片。
2. **向后兼容 `registry.json` 与 `dsh-ui.config.json`（`schema: "dsh-ui/2"`）**：5 组可选无头旅程原语以 `layer: "journey"` 挂入 `registry.json` 的 `primitives[]`，并附带 `slotDefaults` 槽位推荐映射；`Finder` 现有的依赖拓扑解析器无需改写即可按需拷贝视觉或旅程原语。
3. **诚实的三层报告边界**：宿主内 `finder_creator_ui check` 始终返回 `schema: "dsh-ui/static/1"` 且固定标记 `interaction: "not-tested"`、`host: "not-tested"`；需要执行渲染期体检与故障注入行为验收时，在具备本地终端与 Playwright 的开发环境运行下方独立 CLI。

## 独立使用 CLI（Node `>= 22.13`）

| 阶段 | 命令 | 输出契约与用途 |
| --- | --- | --- |
| 场景减法上下文 | `dsh-ui context --archetype triage --slot sidebar.right.pane.tab` | 输出该旅程原型的减法清单、推荐原语与必测不变量（默认 `context inspector` 保持 `dsh-ui/context/1` 兼容） |
| 生成/校验旅程契约 | `dsh-ui journey --slot sidebar.right.pane.tab --commitment local-reversible --out journey.json` | 生成或校验 `dsh-ui/journey/1`（槽位、承诺等级、继承上下文、输入/弹窗理由、完成态权威来源） |
| 生成槽位模板 | `dsh-ui template main-workbench ./sample --dry-run` | 预览四套槽位模板文件与摘要；生成后支持 `dsh-ui add journey dialog` 追加原语及修改 `dsh-ui.config.json` 中的 `entry` |
| 静态质量门禁 | `dsh-ui check ./sample` | `dsh-ui/static/1`，毫秒级扫描源码、`package.json` 与 `journey.json`，每条命中含行号与 `fix` 指引，`interaction` 恒为 `not-tested` |
| 零配置页面体检 | `dsh-ui scan ./sample/preview.html --trust` | `dsh-ui/scan/1`，测 5 宽度 × 明暗双主题（溢出、裁剪、无障碍名、透明暗底 WCAG 对比度、JS 报错）；双滚动、多输入框、弹窗数与省略号入 `review[]`（`exit 0`） |
| 行为与故障注入验收 | `dsh-ui audit ./sample/case.json --trust` | `dsh-ui/audit/3`（兼容全部 `audit/2` 用例），在核对 `.preview-manifest.json` 摘要后执行正向断言与 `P1–P6` 黑盒故障/冷重载探针 |

退出码：`0` 表示通过，`1` 表示静态规则/页面/旅程不变量未通过，`2` 表示参数、构建摘要过期或浏览器环境错误（环境缺失绝不计为通过）。

## `journey.json`（`dsh-ui/journey/1`）最小示例

```json
{
  "schema": "dsh-ui/journey/1",
  "slot": "sidebar.right.pane.tab",
  "commitment": "local-reversible",
  "firstOpen": "real-or-labeled-sample",
  "inheritedContext": ["host.theme", "host.locale", "workspace.active"],
  "inputs": [],
  "dialogs": [],
  "claims": [
    { "match": "已读", "authority": "hostStore" }
  ]
}
```

- 视图筛选器与页签（`[role="radiogroup"]`、`[role="tablist"]`）属于浏览控制，不计入向用户索取信息的表单输入普查；真正的输入控件（`input / textarea / select`）与阻断弹窗（`<dialog>`）需对应 `missing-intent | disambiguation | permission-boundary | irreversible-consequence` 四类理由之一，且 `local-reversible` 严禁弹确认框。
- 即使未显式提供 `journey.json`，只要界面渲染出「已保存 / 已读 / 已生效 / 已提交 / 已发送」等完成态声明或触发了 `.preview-host` 写入/RPC/会话交接，`dsh-ui audit` 也会自动激活对应的冷重载、写失败、丢回执防重与迟到回执围栏探针。

## 让任意插件（含非 `dsh-ui` 组件库）参加验收

1. 在项目内安装开发依赖 `npm install -D playwright@1.66.0` 并执行 `npx playwright install chromium --only-shell`。
2. 准备本地预览 HTML（仅对已审阅可信代码传入 `--trust`；验收器自动拦截一切非本地网络请求与 WebSocket）。若需测试冷重载持久化与故障注入，将持久化与远端调用接入 `window.__DSH_PREVIEW_HOST__`（详见 `tasks/reading-triage/` 与 `tasks/inspector/`）。
3. 先跑 `npx --no-install dsh-ui scan ./preview.html --trust`，再编写 `case.json` 运行 `npx --no-install dsh-ui audit ./case.json --trust`：

```json
{
  "html": "preview.html",
  "journey": "journey.json",
  "widths": [300, 320, 400],
  "steps": [
    { "action": "count", "selector": "[data-reading-item]", "value": 2 },
    { "action": "press", "selector": "[data-mark-read=\"item-1\"]", "value": "Enter" },
    { "action": "focus", "selector": "[data-mark-read=\"item-2\"]" },
    { "action": "text", "selector": "[data-triage-status]", "value": "已读 1 篇 · 待读 1 篇" }
  ]
}
```

## 一次修复的边界

保留原始失败用例与 `caseHash`，先确认「改坏必失败、修复必通过」，绝不通过删断言或写裸 `window.localStorage` 绕过检查。涉及真实宿主权限、跨进程文件锁、大模型语义分类或外部渠道送达回执的问题，回到插件业务层与真实桌面宿主实测解决，不用前端乐观文案掩盖。
