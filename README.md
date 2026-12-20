# dsh-ui

让 DeepSeek Harness 插件不仅经得起第一次点击，还能让第一次打开它的用户把整件事办完。

**[在线演示 Playground](https://oxmumu3.github.io/dsh-ui/playground.html) · [离线源码](docs/playground.html) · [创造模式速读](QUICK-UI.md) · [验证记录](docs/VERIFICATION.md) · [改动与迁移](CHANGELOG.md)**

![规则检查器的工作区、冲突和变更差异](docs/screenshots/01-studio-light.png)

在本版的 `docs/playground.html` 选「异常」，保留默认的「写入后丢失回执」，点击「应用 1 项变更」。切到 320px 右侧栏，选择「核对结果」。这次操作只改变示例数据，不会动工作区文件。

dsh-ui 是牛村木木山维护的社区项目，采用 MIT 许可，与 DeepSeek 官方没有隶属关系。提供 20 组视觉与基础交互原语、5 组可选无头旅程状态原语（均支持 Host React 与纯 DOM 双实现）、27 个宿主桥接语义令牌、四套槽位模板、两套异构参考任务（`tasks/inspector` 与 `tasks/reading-triage`）以及独立的静态/页面/行为检查工具。原语与基础 CLI 运行期零第三方依赖；浏览器验证使用开发依赖 Playwright，行动卡的 Host 端使用 Zod 校验数据。

## 先确认版本与环境

这里说明的是 **2.7.0 源码和对应安装包**，要求 **Node `>= 22.13`**。在线演示、npm 和「发现好插件」按各自节奏独立更新。先用 `npm view @oxmumu3/dsh-ui version` 确认公开版本：若公开源已发布 2.7.0，直接 `npm install -D @oxmumu3/dsh-ui@2.7.0`；离线或本地预检阶段可在源码根目录运行 `npm pack --ignore-scripts` 生成 `.tgz` 安装包。

## 2.7 新增：跨业务端到端交互旅程三层体系

不同业务的插件步骤各不相同（例如 320px 右栏阅读分拣按回车即归档，而有外部副作用的执行任务必须在回执丢失时冻结防重）。2.7 不强加固定步骤模板，而是把跨业务通用的产品减法与因果不变量做成三层工具链：

1. **写界面前的减法契约（`dsh-ui/journey/1`）**：通过 `dsh-ui journey` 与 `dsh-ui context --archetype <triage|config|co-creation|handoff|external-effect>` 在编码前明确槽位、承诺等级（`local-reversible | staged-config | session-handoff | external-side-effect`）、自动继承的宿主上下文、最少必要输入/弹窗理由以及完成态权威来源；渲染期与实际 DOM 对照（例如本地可逆操作弹确认框、重问宿主已有上下文、首屏空白配置墙直接拦截）。
2. **5 组可选源码复制无头旅程原语（零框架绑定）**：`dsh-ui add journey`（或按需单独添加 `revision-controller`、`transaction-gate`、`collection-focus`、`draft-store`、`session-handoff`）提供单对象版本演进与 `stop` 迟到回执围栏、五态 `unknown(opId)` 防重门禁、筛选列表移除前焦点捕获接续、草稿与已提交版本/执行许可隔离、以及保护原生会话已有草稿与读写错误通道隔离。不使用 `dsh-ui` 原语的第三方界面同样可参加黑盒验收。
3. **黑盒故障注入 `audit/3` 与上下文提醒 `scan` 分层**：`dsh-ui audit`（完全兼容 `audit/2` 用例）按界面声明与行为自动注入冷重载读回（`reload`）、写入失败回滚（`write-error`）、`0ms` 连点与丢回执防重（`lost-receipt`）、停止/改稿后迟到回执丢弃（`hold-response`）、按键后焦点落 `body` 检查、`565px` 短视口盲点确认防护、交互后暗黑对比度复查以及会话草稿保护（`P1–P6`）；而内外双滚动、多输入框、累计弹窗次数与省略号截断等依赖业务上下文的结构信号仅保留在 `dsh-ui scan` 的 `review[]`（`exit 0`），绝不误杀合法工作台。真实大模型自然语言理解、签名桌面宿主实机挂载与真人首用理解度明确保持 `not-tested` 边界，需独立实测。

## 在创造模式里写界面

[发现好插件](https://github.com/oxmumu3/dsh-plugin-finder/releases) 提供按槽位取件和静态检查，并可通过 `@oxmumu3/dsh-ui/static-core` 纯内存零 `fs` 接口离线同步规则与旅程契约校验（不会在用户桌面宿主内自动拉起无头浏览器）。

1. 在 DeepSeek Harness 新建会话，点顶部「标准模式」下拉，切到「创造模式」。
2. 复制下面这句话发给 Agent，弹出授权时点「允许」：
```text
请通过插件管理器，从 npm 官方源安装并启用 @oxmumu3/dsh-plugin-finder@latest。完成后请核对版本和启用状态，再带我打开左侧「发现好插件」。
```
（也可以在「插件 -> 添加插件」直接填入 `@oxmumu3/dsh-plugin-finder@latest` 安装并启用。）
开源仓库与图文说明（觉得有帮助欢迎点个 Star）：
https://github.com/oxmumu3/dsh-plugin-finder

开启「创造模式经验」后，直接描述你想做的界面（例如：“帮我做个右栏阅读清单，能筛选未读、按回车标记已读，窄窗口也能用”）。详见 [接入说明与检查边界](docs/ECOSYSTEM-INTEGRATION.md) 或 [插件经验速查](https://github.com/oxmumu3/dsh-plugin-lessons/blob/main/QUICK.md)。

## 从一个已有插件开始

在插件项目根目录（Node `>= 22.13`）执行下列命令。离线验证时可将第一行换为 `npm install -D ./oxmumu3-dsh-ui-2.7.0.tgz`；使用本仓源码时将 `npx --no-install dsh-ui` 换成 `node bin/dsh-ui.mjs`。

```sh
npm install -D @oxmumu3/dsh-ui@2.7.0
npx --no-install dsh-ui --version
npx --no-install dsh-ui init --prefix myp --flavor dom
npx --no-install dsh-ui add execution-trace button journey
npx --no-install dsh-ui journey --slot sidebar.right.pane.tab --commitment local-reversible --out ./journey.json
npx --no-install dsh-ui check .
```

在已有构建入口引入 `src-ui/myp-tokens.css` 和 `src-ui/myp-ui.css`，最外层元素加 `myp-root`。使用 React 时执行 `init --flavor react` 和 `add button transaction-gate`，在 `window.__ModuleLoader__.load` 工厂中调用 `createButton(require('react'))`（部分或全部添加均可直接导入 `createDshUiReact`），严禁在 `dependencies` 中打包第二份 `react` 或 `react-dom`。

配置和来源摘要保存在 `dsh-ui.config.json`。先用 `update` 查看变化，再用 `update --apply` 应用；存在本地修改时会拒绝覆盖并列出冲突文件。部署时将 MIT 许可与复制的源码一同保留。

## 新建插件

在已安装本版 CLI 的 npm 项目根目录运行：

```sh
npx --no-install dsh-ui context --archetype triage --slot sidebar.right.pane.tab
npx --no-install dsh-ui template main-workbench ./example --dry-run
npx --no-install dsh-ui template main-workbench ./example
```

| 模板 / 参考任务 | 槽位入口 | 交互与不变量侧重 |
| --- | --- | --- |
| `main-workbench` | 左侧「规则检查示例」（`main`） | 检查规则、筛选、查看差异、回执丢失只读核对、完成后收起提交 |
| `rightbar-inspector` | 右侧栏标签（`sidebar.right.pane.tab`） | 在 `300–400px` 窄栏完成异常核对与幂等恢复 |
| `action-card` | 会话行动卡（`actionCards`） | 宿主记录单次确认，决策后退化为只读历史回执 |
| `settings-section` | 设置分区（`settings.section`） | 偏好读写、失败原位保留与冷启动读回 |
| `tasks/reading-triage` | 右栏阅读分拣参考任务（`300/320/400px`） | 零确认弹窗、`Enter` 归档焦点平滑接续、写失败回滚与冷重载持久读回 |

生成的模板目录内可直接运行 `npx --no-install dsh-ui add journey dialog` 追加所需原语；若将 `tasks/inspector` 重命名为自定义业务目录，同步更新 `dsh-ui.config.json` 中的 `"entry"` 后即可正常 `node prepare.mjs` 构建与验收。

### 验证自己刚改的模板

审阅本地代码后在父项目执行：

```sh
npm install -D esbuild@0.28.2 react@19.3.1 react-dom@19.3.1 playwright@1.66.0
npx --no-install playwright install chromium --only-shell
node ./example/prepare.mjs
npx --no-install dsh-ui audit ./example/case.json --trust
```

预览页通过受控宿主桥接（`.preview-host.js`）加载本目录实际构建出的 `client.js`，并校验 `.preview-manifest.json` 摘要；源码修改后未重新构建、或直接用裸 `window.localStorage` 伪造持久化均会在冷重载探针下失败。真实桌面端安装、权限、外部通道回执与重启效果仍需单独验证，详见 [验证范围](docs/VERIFICATION.md)。

## 不换组件库也能验收

任何使用原生 DOM、React 或第三方组件库的 DSH 插件，只要提供可独立打开的本地预览 HTML，均可参加零配置页面体检与黑盒交互旅程验收：

```sh
npm install -D playwright@1.66.0
npx playwright install chromium --only-shell
npx --no-install dsh-ui scan ./preview/index.html --trust
npx --no-install dsh-ui audit ./preview/case.json --trust
```

`check` 仅做毫秒级静态扫描；`scan` 和 `audit` 会在隔离的本地无头 Chromium 中执行待测 HTML（拦截外部网络请求，请仅对已审阅可信代码传入 `--trust`）。详见 [自定义用例与 JSON 接口](docs/ECOSYSTEM-INTEGRATION.md)。

| 旧版选中异常 | 新版筛选后的实际结果 |
| --- | --- |
| ![旧版保留无关行](docs/screenshots/before.png) | ![新版仅保留冲突](docs/screenshots/after.png) |

## 开发与贡献

使用 **Node `>= 22.13`** 开发。运行 `npm ci --ignore-scripts`、`npx playwright install chromium --only-shell`、`npm run verify`。编辑 `tasks/`、`registry/`、`lib/` 或 `studio/` 后重新执行 `npm run build`，勿手工编辑构建生成的 `client.js` 与 `docs/playground.html`。

## Acknowledgments & Design Inspiration

`dsh-ui` was built independently from scratch (**零源码复制、独立洁净室实现 / zero upstream source code copied, independent clean-room implementation**) inspired by the architectural and state-modeling discipline of:
- [`shadcn/ui`](https://github.com/shadcn-ui/ui) (MIT) & [`vercel/ai-elements`](https://github.com/vercel/ai-elements) (Apache-2.0) — source-copy registry distribution and optional additive layers (`layer: "journey"`) with zero framework lock-in
- [`@xstate/store` (`statelyai/xstate`)](https://github.com/statelyai/xstate) (MIT) — pure synchronous state/effect transition discipline, adapted in clean room for DSH draft-clear vs committed-undo separation and non-inherited rollback consent
- [`@zag-js/collection` (`chakra-ui/zag`)](https://github.com/chakra-ui/zag) (MIT) — disabled-skipping collection navigation ideas, extended in clean room with pre-exit index capture (`CollectionFocus`) for filtered DSH triage lists
- [`@tanstack/query-core` (`TanStack/query`)](https://github.com/TanStack/query) (MIT) — zero-auto-retry mutation defaults and cancellation boundaries, extended in clean room into a 5-state `unknown(opId)` effect-certainty lattice (`TransactionGate`)
- [`@testing-library/user-event`](https://github.com/testing-library/user-event) (MIT) — focusable-element destination semantics informing real Chromium post-keypress focus-drop checks in `dsh-ui audit`
- [`ant-design/ant-design`](https://github.com/ant-design/ant-design) (MIT) & [`ant-design/x`](https://github.com/ant-design/x) (MIT) — 3-tier token layering (`Seed -> Bridge -> Semantic`), CJK readability, and `ThoughtChain`-style AI execution trace patterns
- [`mui/base-ui`](https://github.com/mui/base-ui) (MIT) & [`openai/apps-sdk-ui`](https://github.com/openai/apps-sdk-ui) (MIT) — rigorous `aria-checked`/`tablist`/native `<dialog>` keyboard & focus mechanics and compact AI card ergonomics
- [`microsoft/vscode-webview-ui-toolkit`](https://github.com/microsoft/vscode-webview-ui-toolkit) (MIT) — host CSS variable token bridging with standalone Light/Dark fallbacks
- [`google-gemini/demolab` (`gemini-frontend-design`)](https://github.com/google-gemini/demolab) (Apache-2.0) & [`google-labs-code/design.md`](https://github.com/google-labs-code/design.md) (Apache-2.0) — anti-AI-slop discipline (zero eyebrows/decorative pills, `SegmentedControl` over button walls, single-file `DESIGN.md` contracts)

DSH ecosystem references include [dsh-components](https://github.com/hairyf/dsh-components), [dsh-plugin-ui-components](https://github.com/seed-forge/dsh-plugin-ui-components), [dsh-settings-ui](https://github.com/KaramachiA217/dsh-settings-ui) and [dsh-ui-components](https://github.com/dsh-plugins/dsh-ui-components). Their approaches to component discovery, package verification, shared settings and host styling informed the review. The implementation here is independent. No source from these projects is bundled.
