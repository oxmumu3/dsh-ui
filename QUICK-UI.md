# dsh-ui 2.6.0 · 创造模式速读
在源码目录用 node bin/dsh-ui.mjs，已装本地包则用 npx --no-install dsh-ui。先 context inspector --slot main。
用 template main-workbench ./sample --dry-run 查看将写入的文件。新建用 template，已有插件用 init --prefix myp --flavor dom 再 add execution-trace。不要覆盖本地修改。
在 Host 的 window.__ModuleLoader__.load 工厂内 require("react")，勿打包 React 或导入私有宿主 UI。注册随 ctx.effect 回收。检查真实 SDK 的槽位和入口。
使用 src-ui/index.js 中的实际导出。React 工厂接收共享 React，DOM 工厂直接收参数。加载 tokens 和 ui 两份 CSS，最外层加对应前缀的 root 类。
遵循 body[data-ds-dark-theme]、--dsw-alias-*、宿主字号和窗口留白。按容器布局。圆点和胶囊加 corner-shape: round。键盘移动选择也移动焦点。弹窗用 showModal。
对象、后果、唯一主动作优先。文案允许换行，图标有可访问名称，状态带文字。等待时禁用重复操作。不要虚构撤回、复制成功或完成。
宿主负责权限和幂等。未确认时保留操作 ID 并读回，禁止自动重写。处理 decision 和失效卡片。示例数据要明确标注。
先 check <dir>。可信任的本地页面用 scan index.html --trust 查宽窄/明暗/对比度，有交互用例再用 audit case.json --trust 按失败步骤最小修复并复跑。未跑宿主或交互时显式报告。
## 任务
inspector · tasks/inspector/view.js · docs/inspector.case.json · 筛选异常后仅保留冲突 → 核对所改对象与新旧值 → 回执丢失后只读核对 → 完成后不再提供提交
## 模板
- main-workbench · main · Editable split view of one rules review with sidebar entry
- rightbar-inspector · sidebar.right.pane.tab · Keyed pane body for an owner that dispatches its key
- action-card · actionCards · Host skill and decision record with a matching client body
- settings-section · settings.section · Persistent filter preference with save-failure recovery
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
