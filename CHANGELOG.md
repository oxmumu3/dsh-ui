# v2.7.0

- **跨业务端到端交互旅程体系（100% 兼容 2.6）**：
  - **编码前减法契约（`dsh-ui/journey/1`）**：新增 `dsh-ui journey` 命令与 `dsh-ui context --archetype <triage|config|co-creation|handoff|external-effect>`，在写界面前校验槽位、承诺等级（`local-reversible | staged-config | session-handoff | external-side-effect`）、继承上下文、输入/弹窗理由与权威完成判据。
  - **5 组可选无头旅程原语（`layer: "journey"`，Host React + DOM 双实现，零第三方依赖）**：新增 `revision-controller`（单对象版本演进与 `stop` 迟到回执围栏）、`transaction-gate`（五态 `unknown(opId)` 防重门禁）、`collection-focus`（筛选列表项退出前索引捕获与焦点平滑接续）、`draft-store`（草稿清空与已提交版本撤回分离、回退清除旧执行许可）、`session-handoff`（保护宿主会话已有草稿与轮询/写操作错误通道隔离），支持 `dsh-ui add journey` 一键取用，且不强制第三方界面绑定。
  - **黑盒对抗探针 `audit/3` 与上下文提醒 `scan` 分离**：`dsh-ui audit` 完全向后兼容 `audit/2` 用例，新增受控宿主桥接（冷 `reload` 跨越模拟存储持久、裸 `localStorage` 冷重载清零、可编程故障注入 `write-error / lost-receipt / hold-response / existing-session-draft / poll-tick`）、`565px` 短视口盲点确认拦截、按键后焦点落 `body` 检测与交互后暗黑对比度复查（`P1–P6`）；`nested-scroll`、多输入框、弹窗次数与省略号截断严格保留在 `scan` 的 `review[]`（`exit 0`）。
  - **异构双参考任务与真实多旅程突变基准**：新增右栏零弹窗键盘分拣任务 `tasks/reading-triage`（`300/320/400px`），并基于真实插件《发现好插件》`0.17.6` 三条迥异旅程与右栏阅读清单建立「改坏必红、还原必绿」突变测试集。
- **纯内存零 `fs` 静态核心（`@oxmumu3/dsh-ui/static-core`）**：抽离 `lib/static-core.mjs`（`checkSource`、`checkPackageJson`、`validateJourney`、`rewritePrefix`），彻底解除「发现好插件」创造模式离线同步对 CLI 文件的字符串切片耦合；新增 `DSH-BUNDLED-REACT`、多行及 `-settings/-theme` 私有宿主包拦截、`#rrggbbaa` / 裸 `rgb()/hsl()` 检测、视图层 `DSH-RAW-LOCALSTORAGE` 提醒及逐条 `fix` 修复指引。
- **1.0 / 2.5 / 2.6 系统性体验与工具修复**：
  - 修复 `scan` 在透明背景暗黑主题下跳过对比度计算的盲区（默认对齐 `#141518` 宿主暗面），补齐无名表单控件与控件前景色对比度扫描。
  - 解锁模板目录内 `dsh-ui add` 与 `dsh-ui.config.json` 自定义 `entry`；部分添加 React 原语时同步导出子集 `createDshUiReact`；统一声明 `engines.node: ">=22.13"`。
  - 修复 React `Dialog` 关闭焦点还原与拖拽越界误关、`SegmentedControl`/`Tabs` 未命中值时 `tabIndex=0` 兜底、`SearchField` 清空归还焦点与 `disabled`、`ActionCard`/`ApprovalBanner` 加载锁与 Unicode 安全截断、无命名容器下 `@container` 响应、以及 Playground `ApprovalBanner` 决策后收敛状态。

# v2.6.0

- **用例迁移**　`audit/2` 默认整段匹配文字。需要包含判断时显式添加 `"match": "contains"`。新增表单实时值断言、可见项计数、资源摘要和模板过期检查。
- 四套模板附带可编辑源码、开发用预览和本地用例。修复行内动作误触、筛选焦点丢失、回执未知时的冲突提示和组件写死的授权保证。
- 升级 DSH `0.3.x` 兼容（`>=0.3.0-rc.1 <0.4.0-0`）：四套模板与开发测试依赖对齐 `0.3.0-rc.4` SDK 与 React 19，同步升级 `verify-playground.mjs` 与 `verify-desktop.mjs`。
- 新增零配置浏览器体检命令 `dsh-ui scan <index.html> --trust`（输出 `dsh-ui/scan/1` 结构化报告），无需手写 `case.json` 即可在 `300–1080px` × 明暗双主题下排查页面溢出、元素裁剪、省略号截断歧义、缺失无障碍名称、WCAG 对比度和运行时报错；顺手修掉 `scan` 首次跑自家 Playground 时发现的闭合 `<details>` 内部触发器可见性判定盲区。
- 新增 GitHub Pages 在线 Playground 工作流与 `docs/index.html` 跳转入口，README 补齐公开 npm 安装命令与零门槛体验路径，并新增先导消融对照实测报告 `docs/BENCHMARK-PILOT.md`。

# v2.5.0

- 规则与快照检查器、同源 Playground、创造模式任务上下文和可独立使用的浏览器验收工具。
- 修复 tgz 缺少 CLI 依赖、软链接静默退出、前缀丢失、间接依赖和聚合导出缺失。更新时报告本地冲突。
- 四个模板带样式、生命周期清理与明确的宿主目标。行动卡增加 Host 和客户端注册。默认不声明可撤回。修复筛选、键盘焦点、剪贴板拒绝与必要文字的对比度。

## 从 v1 迁移

旧组件可继续保留。v1 配置没有文件摘要，请先在新目录生成，用差异工具合并原有改动。相同目标目录不能直接切换前缀或 React / DOM。主面板与行动卡模板已更换业务示例和注册标识，勿直接覆盖正在使用的插件。check 在没有可检查文件时会返回非零退出值。
