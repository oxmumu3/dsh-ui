# v2.7.0 验证范围

2026-12-19 · Apple Silicon · Node `>= 22.13` · 目标 SDK 为 `0.3.0-rc.4`（模板声明 `>=0.3.0-rc.1 <0.4.0-0`）。未对未实测的宿主版本、线上大模型语义理解率或真实首次用户主观理解度作出自动通过承诺。

| 验证层级 | 实际覆盖范围 | 明确不涉及（保持 `not-tested` 边界） |
| --- | --- | --- |
| `npm run check:self` / `@oxmumu3/dsh-ui/static-core` | 纯内存零 `fs` 静态规则（私有宿主 UI 包、裸色值、`@media` 分屏风险、`transition: all`、`0.2.3+` 超椭圆胶囊防护、`<iframe>`、装饰性眉标、视图层裸 `localStorage`、`package.json` 重复打包 `react`）与 `dsh-ui/journey/1` 减法契约语法校验 | 任何真实 DOM 渲染、异步并发或宿主持久化行为 |
| `npm test` | Node 单测全集：静态规则与 `fix` 提示、CLI 前缀重写、模板内 `dsh-ui add` 与自定义 `entry`、`QUICK-UI.md <= 10KB`、25 组双味原语行为与 SSR、创造模式 `static-core` 纯内存接缝、`tasks/inspector` 与 `tasks/reading-triage` 双参考任务、`scan` 透明暗黑对比度与无名输入检测、以及基于《发现好插件》`0.17.6` 四类真实业务旅程的黑盒故障注入与突变回归 | 真实桌面 Electron 进程与外部联网服务 |
| `npm run test:slots` | 官方 `SlotTestRuntime`（`0.3.0-rc.4` + React 19）、真实客户端槽位注册表、卸载清理与重新挂载、React 与 DOM 键盘焦点一致性 | Host 后台文件落盘、完整模型多轮对话 |
| `npm run test:pack` | 全新临时目录、独立空缓存、离线安装 `.tgz`、CLI 可执行链接、间接依赖、四套模板重建与「改坏必红、还原必绿」浏览器验收、二次打包洁净度校验 | 公共 npm 镜像同步时延 |
| `npm run verify:playground` | Chromium、全部视觉与无头旅程原语演示、13 种视口、4 种主题 × 9 对令牌对比度、超长路径、字号缩放、键盘操作、剪贴板拒绝、回执未知及 `dsh-ui scan` 体检 | 全站完整 WCAG 认证或主观审美打分 |
| 隔离签名桌面（2.6 基线实机记录） | 签名官方 `0.3.0-rc.4` 桌面临时 profile 安装四包、主面板变更与设置偏好重启读回、卸载后冷启动无残留 | 右栏及行动卡完整外部业务、真实大模型 NLU、真人可用性走查、Windows / Linux |

## 2.7 黑盒故障注入与「改坏必红、还原必绿」准则

`dsh-ui audit`（`dsh-ui/audit/3`，兼容 `audit/2` 用例）不仅回放作者编写的正向步骤，还会根据界面实际出现的完成态声明与宿主桥接调用，自动执行六类确定性黑盒检验，并严格与 `dsh-ui scan` 的上下文提醒分层：

1. **严格拦截（`exit 1`，有明确因果或结构违规证据）**：
   - `P1` 结构减法违约：`local-reversible` 弹出确认 `<dialog>`、未声明的可见表单提示项、重问模拟宿主 `context` 已有字段、或首屏零可用项的空白配置墙。
   - `P2` 虚假完成态（`no-phantom-completion`）：声称「已保存 / 已读 / 已生效 / 已提交 / 已发送」但在冷 `page.reload()` 后丢失（包括绕过 `hostStore` 偷写裸 `window.localStorage`），或在 `write-error` 注入时仍显示完成态。
   - `P3` 不确定回执下的重复副作用（`idempotent-under-uncertainty`）：`0ms` 连点触发多次写入，或 `lost-receipt` 后未进入只读核对态而允许盲目重发第二次写入。
   - `P4` 迟到回执覆盖新状态（`no-stale-overwrite`）：点击「停止」或修改为 `v2` 后，迟到释放的 `v1` 响应覆盖了当前内容、清除了停止状态或误标 `v2` 已确认。
   - `P5` 焦点丢失、短窗盲点确认与交互后暗黑失读：按键操作或移除当前筛选行后 `activeElement` 落回 `document.body`；`565px` 短视口下确认按钮可点但最新变更摘要与按钮邻近提示均滚出视口外；交互展开后的错误条或弹窗在暗黑模式下对比度 `< 4.5:1` 或缺失无障碍名。
   - `P6` 会话交接失实与轮询抹错（`honest-session-handoff`）：预填草稿覆盖宿主输入框已有草稿、仅预填就声称「已执行 / 已发送」、或后台状态轮询擦除了尚未解决的写操作报错。
2. **上下文审阅提醒（`scan` `review[]`，`exit 0`）**：
   - `nested-scroll`（独立主从双滚动可能合理）、多可见输入框、累计打开弹窗次数、`ellipsis-truncation` 省略号裁剪。
3. **禁止伪造确定性的红线**：
   - 严禁在 `dsh-ui` 内用正则关键词假冒自然语言理解（如旧实验中反把“不要导出 CSV”执行成导出）；真实意图分类必须在接通真实模型的插件测试中独立验证，报告中固定标记 `semanticCopyAndNlu: "not-tested"` 与 `hostRuntime: "not-tested"`。

## 本地完整复现

```sh
npm ci --ignore-scripts
npx playwright install chromium --only-shell
DUI_REPORT=/tmp/browser.json DUI_PACK_DIR=/tmp/dsh-ui-pack npm run verify
```
