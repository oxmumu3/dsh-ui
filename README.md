# dsh-ui

让 DeepSeek Harness 插件经得起第一次点击。

**[打开演示源码](docs/playground.html) · [创造模式速读](QUICK-UI.md) · [验证记录](docs/VERIFICATION.md) · [改动与迁移](CHANGELOG.md)**

![规则检查器的工作区、冲突和变更差异](docs/screenshots/01-studio-light.png)

下载仓库后双击 `docs/playground.html` 即可离线操作。选「异常」，把模拟情况改成「写入后丢失回执」，点击「应用 1 项变更」。切到 320px 右侧栏，选择「核对结果」。这次操作只改变示例数据，不会动工作区文件。

dsh-ui 是牛村木木山维护的社区项目，采用 MIT 许可，与 DeepSeek 官方没有隶属关系。提供 20 组 Host React 和 DOM 原语、27 个语义令牌、四个槽位模板和独立的界面检查工具。原语和基础 CLI 运行期零第三方依赖。浏览器验证使用开发依赖 Playwright，行动卡的 Host 端使用 Zod 验证数据。

## 在创造模式里写界面

[发现好插件 0.17.0](https://github.com/oxmumu3/dsh-plugin-finder/releases/tag/v0.17.0) 已内置这套组件和静态检查。开启「创造模式经验」，直接描述你想做的界面。支持按会话提供工具时，Agent 可以按槽位取用源码，绑定目录后每次记录搭架子、加功能或验证进度都会复查。看 [阅读清单示例和检查边界](docs/ECOSYSTEM-INTEGRATION.md) 或 [插件经验速查](https://github.com/oxmumu3/dsh-plugin-lessons/blob/main/QUICK.md)。

## 从一个已有插件开始

在插件项目安装本仓库打出的归档，或直接在 dsh-ui 源码根目录运行 `node bin/dsh-ui.mjs`。以下示例使用本地安装的 CLI。

```sh
npm install -D ./oxmumu3-dsh-ui-2.5.0.tgz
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

```sh
node bin/dsh-ui.mjs context inspector --slot main
node bin/dsh-ui.mjs template main-workbench ./example --dry-run
node bin/dsh-ui.mjs template main-workbench ./example
```

| 模板 | 入口 | 示例行为 |
| --- | --- | --- |
| main-workbench | 左侧「规则检查示例」 | 检查规则、筛选、查看差异、应用示例变更 |
| rightbar-inspector | 右侧栏新标签引导 | 在窄栏内完成相同操作 |
| action-card | 会话中的 review-workspace-example Skill | 宿主记录用户确认，失效时关闭操作 |
| settings-section | 设置分区 | 切换并保存只看异常的偏好 |

模板以 SDK `0.2.2-rc.5` 为目标。用 CLI 生成后再打包，原始模板目录依赖构建和复制步骤。各模板可独立使用。它们的示例存储互相隔离。Playground 通过同一状态对象演示多槽联动，接入生产时请替换 [示例适配器](tasks/inspector/model.js)，实现按工作区和会话隔离的持久化、写入授权、幂等和结果查询。

## 不换组件库也能验收

```sh
npm install -D playwright@1.66.0
npx playwright install chromium --only-shell
node bin/dsh-ui.mjs audit docs/inspector.case.json --trust
```

`check` 只检查静态规则。`audit` 会执行本地 HTML 样例，请先审阅代码。失败报告给出步骤、实际值、宽度、文件摘要和复跑命令。可直接把结果交给创造模式修复。详见 [自定义用例与 JSON 接口](docs/ECOSYSTEM-INTEGRATION.md)。

| 旧版选中异常 | 新版筛选后的实际结果 |
| --- | --- |
| ![旧版保留无关行](docs/screenshots/before.png) | ![新版仅保留冲突](docs/screenshots/after.png) |

这是两个已知样本的浏览器回归。模型对照实验另见 [实验协议与评分器](bench/README.md)，没有公布模型胜率。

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
