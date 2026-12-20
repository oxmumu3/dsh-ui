# dsh-ui

让 DeepSeek Harness 插件经得起第一次点击。

**[在线演示 Playground](https://oxmumu3.github.io/dsh-ui/playground.html) · [离线源码](docs/playground.html) · [创造模式速读](QUICK-UI.md) · [验证记录](docs/VERIFICATION.md) · [改动与迁移](CHANGELOG.md)**

![规则检查器的工作区、冲突和变更差异](docs/screenshots/01-studio-light.png)

在本版的 `docs/playground.html` 选「异常」，保留默认的「写入后丢失回执」，点击「应用 1 项变更」。切到 320px 右侧栏，选择「核对结果」。这次操作只改变示例数据，不会动工作区文件。

dsh-ui 是牛村木木山维护的社区项目，采用 MIT 许可，与 DeepSeek 官方没有隶属关系。提供 20 组 Host React 和 DOM 原语、27 个语义令牌、四个槽位模板和独立的界面检查工具。原语和基础 CLI 运行期零第三方依赖。浏览器验证使用开发依赖 Playwright，行动卡的 Host 端使用 Zod 验证数据。

## 先确认版本

这里说明的是 **2.6.0 源码和对应安装包**。在线演示、npm 和 Finder 独立更新。先用 `npm view @oxmumu3/dsh-ui version` 确认公开版本。若仍是 2.5.0，下面的浏览器体检、模板自检和新版断言需要使用本版源码或本版 tgz。在源码根目录运行 `npm pack --ignore-scripts` 可以生成安装包。

## 在创造模式里写界面

[发现好插件 0.17.2+](https://github.com/oxmumu3/dsh-plugin-finder/releases) 提供组件和静态检查。核对过的 0.17.5 内置 dsh-ui 2.5.0，不会自动运行 2.6 的页面和交互测试。在 DeepSeek Harness 新建会话，点顶部「标准模式」下拉切到「创造模式」，复制下面这句话发给 Agent（弹出授权时点「允许」）：

```text
请通过插件管理器，从 npm 官方源安装并启用 @oxmumu3/dsh-plugin-finder@latest。完成后请核对版本和启用状态，再带我打开左侧「发现好插件」。
```

开启「创造模式经验」后，直接描述你想做的界面（例如：“帮我做个右栏阅读清单，能筛选未读、按回车标记已读，窄窗口也能用”）。支持按会话提供工具时，Agent 可以按槽位取用源码，绑定目录后每次记录搭架子、加功能或验证进度都会复查。看 [阅读清单示例和检查边界](docs/ECOSYSTEM-INTEGRATION.md) 或 [插件经验速查](https://github.com/oxmumu3/dsh-plugin-lessons/blob/main/QUICK.md)。

## 从一个已有插件开始

把本版 tgz 放进插件项目后，在项目根目录执行下列命令。若 npm 已提供 2.6.0，第一行也可用 `npm install -D @oxmumu3/dsh-ui@2.6.0`。使用源码时，把 `npx --no-install dsh-ui` 换成源码根目录的 `node bin/dsh-ui.mjs`。

```sh
npm install -D ./oxmumu3-dsh-ui-2.6.0.tgz
npx --no-install dsh-ui --version
npx --no-install dsh-ui init --prefix myp --flavor dom
npx --no-install dsh-ui add execution-trace button
npx --no-install dsh-ui check ./src-ui
```

在已有构建入口引入 `src-ui/myp-tokens.css` 和 `src-ui/myp-ui.css`，最外层元素加 `myp-root`。导入路径按你的入口调整。

```js
import { createExecutionTrace } from './src-ui/index.js'

const trace = createExecutionTrace({
  steps: [{ state: 'done', stateLabel: '已读取', title: '工作区规则', detail: 'workspace.rules.json' }]
})
document.querySelector('.myp-root').append(trace)
```

使用 React 时在空目录执行 `init --flavor react` 和 `add button`，从本地 index.js 导入 `createButton`，再在 ModuleLoader 工厂中调用 `createButton(require('react'))`。使用 `add all` 还可导入 `createDshUiReact`。不要打包另一份 React。

配置和来源摘要保存在 `dsh-ui.config.json`。先用 `update` 查看变化，再用 `update --apply` 应用。存在手改时先在空目录重新生成并合并，工具会保留本地文件。部署时将 MIT 许可与复制的源码一同保留。

## 新建插件

在已安装本版 CLI 的 npm 项目根目录运行。

```sh
npx --no-install dsh-ui context inspector --slot main
npx --no-install dsh-ui template main-workbench ./example --dry-run
npx --no-install dsh-ui template main-workbench ./example
```

| 模板 | 入口 | 示例行为 |
| --- | --- | --- |
| main-workbench | 左侧「规则检查示例」 | 检查规则、筛选、查看差异、应用示例变更 |
| rightbar-inspector | 右侧栏新标签引导 | 在窄栏内完成相同操作 |
| action-card | 会话中的 review-workspace-example Skill | 宿主记录用户确认，失效时关闭操作 |
| settings-section | 设置分区 | 切换并保存只看异常的偏好 |

生成的 `example/tasks/inspector/` 里有界面、逻辑和样式源码。主面板与右栏从 `model.js` 中的 `demoAdapter` 开始替换，设置页还需核对读写的偏好值，行动卡从 `proposal.js` 和宿主端 `index.js` 开始改。保留宿主 React 和卸载清理。四个模板按包名隔离数据。接成同一任务需要业务侧提供授权、共享存储、幂等写入和按操作编号核对的能力。

### 验证自己刚改的模板

审阅本地代码后在父项目执行。前两行只需准备一次。每次改动后重跑后两行，替换业务时也要更新 `case.json` 中的预期。

```sh
npm install -D esbuild@0.28.2 react@19.3.1 react-dom@19.3.1 playwright@1.66.0
npx --no-install playwright install chromium --only-shell
node ./example/prepare.mjs
npx --no-install dsh-ui audit ./example/case.json --trust
```

预览页在模拟宿主里加载本目录的 `client.js`。构建输出的 SHA-256 应与报告 `clientHash` 及各宽度 `resources["client.js"]` 一致。源码已改、构建过期或脚本缺失会阻止通过。独立模板的 npm 包排除本地预览和测试工具，仍使用宿主 React。仓库的 `docs/inspector.case.json` 只验演示。

模板声明 `>=0.3.0-rc.1 <0.4.0-0`。本版针对 `0.3.0-rc.4` SDK 验证。真实桌面端安装、启用、重启和卸载另验，详见[验证范围](docs/VERIFICATION.md)。

## 不换组件库也能验收

可以用现有的 `preview/index.html` 检查溢出、裁剪、无障碍名称、低对比度和运行时报错。默认覆盖 5 个宽度和明暗双主题。需要验证业务行为时，在同目录准备[自己的用例](docs/ECOSYSTEM-INTEGRATION.md)。

```sh
npm install -D playwright@1.66.0
npx playwright install chromium --only-shell
npx --no-install dsh-ui scan ./preview/index.html --trust
npx --no-install dsh-ui audit ./preview/case.json --trust
```

`check` 只检查静态规则。`scan` 和 `audit` 都会在临时本地浏览器上下文执行待测 HTML，请先审阅代码。失败报告给出具体宽度、主题、出错元素/步骤、实际值、文件摘要和复跑命令，可直接交给创造模式最小修复后重跑。详见 [自定义用例与 JSON 接口](docs/ECOSYSTEM-INTEGRATION.md)。

| 旧版选中异常 | 新版筛选后的实际结果 |
| --- | --- |
| ![旧版保留无关行](docs/screenshots/before.png) | ![新版仅保留冲突](docs/screenshots/after.png) |

这是两个已知样本的浏览器回归。实验协议与真实模型试跑对照见 [实验协议](bench/README.md) 与 [先导实测报告](docs/BENCHMARK-PILOT.md)。

## 开发与贡献

使用 Node 24 或更新版本开发。运行 `npm ci --ignore-scripts`、`npx playwright install chromium --only-shell`、`npm run verify`。编辑 `tasks/inspector/`、`registry/` 和 `studio/` 后重新执行 `npm run build`。请勿单独修改生成的 client.js 和 playground.html。

欢迎提交脱敏的最小失败样例、版本、触发路径和正确结果。优先把真实失败转为可复跑用例。
## Acknowledgments & Design Inspiration

`dsh-ui` was built independently from scratch (**zero upstream source code copied**) as a clean-room implementation inspired by the architectural discipline of:
- [`shadcn/ui`](https://github.com/shadcn-ui/ui) (MIT) & [`vercel/ai-elements`](https://github.com/vercel/ai-elements) (Apache-2.0) — source-copy distribution with zero lock-in
- [`ant-design/ant-design`](https://github.com/ant-design/ant-design) (MIT) & [`ant-design/x`](https://github.com/ant-design/x) (MIT) — 3-tier token layering (`Seed -> Bridge -> Semantic`), CJK readability, and `ThoughtChain`-style AI execution trace patterns
- [`mui/base-ui`](https://github.com/mui/base-ui) (MIT) & [`openai/apps-sdk-ui`](https://github.com/openai/apps-sdk-ui) (MIT) — rigorous `aria-checked`/`tablist`/native `<dialog>` keyboard & focus mechanics and compact AI card ergonomics
- [`microsoft/vscode-webview-ui-toolkit`](https://github.com/microsoft/vscode-webview-ui-toolkit) (MIT) — host CSS variable token bridging with standalone Light/Dark fallbacks
- [`google-gemini/demolab` (`gemini-frontend-design`)](https://github.com/google-gemini/demolab) (Apache-2.0) & [`google-labs-code/design.md`](https://github.com/google-labs-code/design.md) (Apache-2.0) — anti-AI-slop discipline (zero eyebrows/decorative pills, `SegmentedControl` over button walls, single-file `DESIGN.md` contracts)

DSH ecosystem references include [dsh-components](https://github.com/hairyf/dsh-components), [dsh-plugin-ui-components](https://github.com/seed-forge/dsh-plugin-ui-components), [dsh-settings-ui](https://github.com/KaramachiA217/dsh-settings-ui) and [dsh-ui-components](https://github.com/dsh-plugins/dsh-ui-components). Their approaches to component discovery, package verification, shared settings and host styling informed the review. The implementation here is independent. No source from these projects is bundled.
