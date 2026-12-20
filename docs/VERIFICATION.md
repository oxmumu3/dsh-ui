# v2.6.0 验证范围

2026-12-19 · Apple Silicon · 目标 SDK 为 `0.3.0-rc.4`（模板声明 `>=0.3.0-rc.1 <0.4.0-0`），实机隔离验证对应签名官方 macOS 分发桌面 `0.3.0-rc.4`。未对未实测的宿主版本或系统平台作出承诺。

| 验证 | 覆盖 | 不涉及 |
| --- | --- | --- |
| npm run test:pack | 新临时目录、独立空缓存、离线安装 tgz、可执行链接、DOM 间接依赖、`docs/index.html`、`docs/playground.html`、四个模板重建和二次打包，浏览器实测本地 client.js 摘要。测试工具在离线安装 CLI 后单独提供 | 全球镜像同步 |
| npm run test:slots | 官方 `SlotTestRuntime`（`0.3.0-rc.4` + React 19）、真实客户端注册表、卸载与重新注册、卡片正文、React 与 DOM 焦点 | Host 业务写入、完整模型对话 |
| npm test | Node 单测（静态 7 规则、CLI 前缀重写与 4 模板、`QUICK-UI.md <= 10KB`、检查器幂等、Tokens AA、以及 `dsh-ui scan` 对无 `--trust` 拦截、过渡动效深色切换与缺陷识别回归） | 宿主进程完整生命周期 |
| npm run verify:playground | Chromium、20 组原语、13 种视口、4 种主题各 9 对文字颜色、长路径、字号、键盘、剪贴板拒绝、回执未知及 `dsh-ui scan`（`10/10` 通过） | 全站 WCAG 合规或审美评分 |
| 隔离桌面 | 签名官方 `0.3.0-rc.4` 桌面临时配置安装四包（0 兼容告警）、启动清单载入四包、主面板筛选和变更、设置页保存偏好、再次启动后分别读回、四包卸载后冷启动核对入口和清单 | 右栏及行动卡的完整桌面业务、alpha、Windows、Linux |
| 先导消融实测 | `gemini-3.8-flash`（`thinking_level: low`）48 次首稿、43 次修复，沿用旧评分，详情见 [先导实测报告](BENCHMARK-PILOT.md) | `B/C` 组、跨模型普遍胜率或宿主实机安装率 |

开发依赖由 package-lock.json 固定。官方测试包在 npm 中的 /client 指向 ModuleLoader 脚本。Vitest 解析到同一包的 src/client 入口，并为两个快照常量直接引用原始定义。行动卡 Host 侧接入测试使用记录替身，客户端使用官方注册表。

### 改坏再恢复

`scripts/verify-pack.mjs` 在临时 npm 项目内修改右栏源码，验证旧构建被拒绝、筛选留错一行时失败、核对按钮接空时失败。此时同一安装包中的演示用例仍可通过。设置页改成写入相反的值时也必须失败。恢复源码后复跑原用例，要求构建摘要与修改前一致。所有改动仅限临时目录。

## 复现

```sh
npm ci --ignore-scripts
npx playwright install chromium --only-shell
DUI_REPORT=/tmp/browser.json DUI_PACK_DIR=/tmp/dsh-ui-pack npm run verify
node scripts/verify-desktop.mjs "/path/to/isolated/DeepSeek Harness.app" /tmp/dsh-ui-pack
```

桌面脚本仅适用于 macOS 上独立解压、签名有效、准确版本的官方副本。每次创建临时 HOME、DSH_HOME 和 Electron 用户目录，仅对该进程操作。独立测试环境里通过官方 CLI 添加本地安装包，配置 profile 的 bundles 显式启用，再走真实 UI 和重启读回。初次安装行动卡需要获取 Zod。更新检查在离线测试应用中不可用。测试结束后保留临时截图供本地核查。

验收样例 [inspector.case.json](inspector.case.json) 让目标容器占满测试视口。300、320、399、400、480、560、719、720、1080px 跑完整回执恢复。额外 390、680、760、1440px 用于独立页面布局探测。
