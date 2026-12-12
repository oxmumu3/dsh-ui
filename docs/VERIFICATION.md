# v2.5.0 验证范围

2026-12-11 · Apple Silicon · 目标 SDK 与官方 macOS 分发桌面均为 0.2.2-rc.5。未对其他宿主版本作出承诺。

| 验证 | 覆盖 | 不涉及 |
| --- | --- | --- |
| npm run test:pack | 新临时目录、独立空缓存、离线安装 tgz、可执行链接、DOM 间接依赖、四个模板二次打包 | 全球镜像同步 |
| npm run test:slots | 官方 SlotTestRuntime、真实客户端注册表、卸载与重新注册、卡片正文、React 与 DOM 焦点 | Host 业务写入、完整模型对话 |
| npm run verify:playground | Chromium、20 组原语、13 种视口、4 种主题各 9 对文字颜色、长路径、字号、键盘、剪贴板拒绝与回执未知 | 全站 WCAG 合规或审美评分 |
| 隔离桌面 | 四包安装、启动清单载入、主面板检查与筛选、应用、再次启动后读回、四包卸载 | 其他三个入口的真人完整任务、alpha、Windows、Linux |
| npm run bench -- --self-test | 120 个试验位置及计分自检 | 任何真实模型胜率 |

开发依赖由 package-lock.json 固定。官方测试包在 npm 中的 /client 指向 ModuleLoader 脚本。Vitest 解析到同一包的 src/client 入口，并为两个快照常量直接引用原始定义。行动卡 Host 侧接入测试使用记录替身，客户端使用官方注册表。

## 复现

```sh
npm ci --ignore-scripts
npx playwright install chromium --only-shell
DUI_REPORT=/tmp/browser.json DUI_PACK_DIR=/tmp/dsh-ui-pack npm run verify
node scripts/verify-desktop.mjs "/path/to/isolated/DeepSeek Harness.app" /tmp/dsh-ui-pack
```

桌面脚本仅适用于 macOS 上独立解压、签名有效、准确版本的官方副本。每次创建临时 HOME、DSH_HOME 和 Electron 用户目录，仅对该进程操作。独立测试环境里通过官方 CLI 添加本地安装包，配置 profile 的 bundles 显式启用，再走真实 UI 和重启读回。初次安装行动卡需要获取 Zod。更新检查在离线测试应用中不可用。测试结束后保留临时截图供本地核查。

验收样例 [inspector.case.json](inspector.case.json) 让目标容器占满测试视口。300、320、399、400、480、560、719、720、1080px 跑完整回执恢复。额外 390、680、760、1440px 用于独立页面布局探测。
