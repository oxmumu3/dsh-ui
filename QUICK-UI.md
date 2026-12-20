# dsh-ui 2.7.0 · 创造模式速读
在源码目录用 node bin/dsh-ui.mjs，已装本地包用 npx --no-install dsh-ui。写界面前先跑 journey --slot <slot> --commitment <level> --out journey.json 做减法，或用 context --archetype <triage|config|co-creation|handoff|external-effect> --slot <slot>。
新建用 template <id> ./sample，生成的模板内可直接 add <ids...|journey> 增量取用原语；自定义目录可改 dsh-ui.config.json 的 entry。已有插件用 init --prefix myp --flavor dom|react 再 add journey button。不覆盖本地修改。
在 Host 的 window.__ModuleLoader__.load 工厂内 require("react")，勿打包 React 或导入私有宿主 UI。注册随 ctx.effect 回收。样式遵循 body[data-ds-dark-theme]、--dsw-alias-*、@container 与 corner-shape: round。弹窗用 showModal。
写界面前四条旅程铁律：① 宿主/会话已有上下文自动继承，严禁空白配置墙或反问已知参数；② local-reversible（如标已读/筛选/常规批更）零确认弹窗，列表项移除后焦点自动交接到下一项或空态按钮（禁跌落 body）；③ staged-config / 改口方案在同一对象 ID 上递增 rev，区分「清草稿」与「撤回已确认版本」（回滚不继承执行授权），stop/新 rev 拦截迟到回执；④ external-side-effect / session-handoff 严禁乐观谎报（预填草稿 != 已执行，保护用户已有未发草稿；回执丢失进 unknown 只读核对、禁盲目重发；轮询报错与写操作报错分通道隔离）。
5 个可选零依赖旅程原语（dsh-ui add journey，亦可用自有状态管理参加黑盒验收）：revision-controller（rev+AbortFence）、transaction-gate（5 态回执锁）、collection-focus（移除前索引锚定焦点）、draft-store（读回验真+草稿/已提交分离）、session-handoff（会话预填保护+双错误通道）。
分层验证：check <dir> 毫秒级纯静态与 journey.json 校验；scan index.html --trust 查 5 宽×明暗对比度/无障碍名（双滚动、多输入框、省略号归入 review[] 不误杀）；audit case.json --trust 执行行为断言，并在 2.7 旅程模式下自动注入冷重载读回（禁裸 localStorage 假持久化）、写失败回滚、0ms 双击幂等、丢回执冻结、迟到 v1 拦截、565px 防盲点确认与交互后暗色对比度检查。未测真实宿主/大模型语义/真人首用时显式报告 not-tested。
生成模板在目录内运行 node prepare.mjs，再 audit case.json --trust，核对 clientHash 与 rows[].resources["client.js"]。docs/inspector.case.json 仅验上游演示。
## 任务
inspector · tasks/inspector/view.js · case.json · 筛选异常后仅保留冲突 → 核对所改对象与新旧值 → 回执丢失后只读核对 → 完成后不再提供提交
reading-triage · tasks/reading-triage/view.js · tasks/reading-triage/case.json · 默认直达未读列表（零确认弹窗、零保存按钮） → 按回车标为已读后焦点自动落到下一条或空态入口 → 写入失败原位保留未读与焦点 → 冷重启读回已读状态
## 模板
- main-workbench · main · 在主面板对照旧目录和新目录，确认后修改示例数据
- rightbar-inspector · sidebar.right.pane.tab · 在右侧窄栏筛选冲突并核对修改结果
- action-card · actionCards · 在会话中记录检查决定，独立模板不会修改文件
- settings-section · settings.section · 保存只看异常的偏好，保存失败时保留原设置
## 实际导出（React / DOM）
- panel-shell · createPanelShell / createPanelShell
- topbar · createTopbar / createTopbar
- section · createSection / createDivider, createSection
- colophon · createColophon / createColophon
- button · createButton / createButton
- segmented-control · createSegmentedControl / createSegmentedControl
- tabs · createTabs / createTabs
- switch · createSwitch / createSwitch
- input · createInputs / createInput, createTextarea, createSearchField
- settings-row · createSettingsRow / createSettingsRow
- card · createCard / createCard
- list-row · createListRow / createList, createListRow
- status-indicator · createStatusIndicator / createStatusIndicator
- dialog · createDialog / attachLightDismiss, createDialog
- feedback · createFeedback / createToast, createEmptyState, createSkeleton
- action-card · countGraphemeUnits, createActionCard / countGraphemeUnits, createActionCard
- execution-trace · createExecutionTrace / createExecutionTrace
- approval-banner · createApprovalBanner / createApprovalBanner
- code-snippet · maskSecret, createCodeSnippet / maskSecret, createCodeSnippet, createKeyValueList
- tooltip · createTooltip / createKbd, createTooltip
- revision-controller · createRevisionController / createRevisionController
- transaction-gate · createTransactionGate / createTransactionGate
- collection-focus · createCollectionFocus / createCollectionFocus
- draft-store · createDraftStore / createDraftStore
- session-handoff · createSessionHandoff / createSessionHandoff
