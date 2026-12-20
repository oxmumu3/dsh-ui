# action-card

宿主只记录确认决定。修改 tasks/inspector/proposal.js 中的卡片正文和 index.js 中的宿主处理。

本项目由 dsh-ui CLI 生成。client.js 是交付给宿主的构建产物。请编辑 tasks/inspector/ 中的 client.js、view.js、model.js 和 style.css。样例使用 demoAdapter，接业务时要替换数据、操作和用例断言。组件源码在 registry/dom/，主题在 tokens/。请保留宿主共享的 React 和卸载清理。

## 本地验证

在包含本目录的 npm 父项目安装对应版本的 dsh-ui。首次在父项目执行前两行。审阅代码后，进入生成目录执行后两行，每次修改后复跑。

```sh
npm install -D esbuild@0.28.2 react@19.3.1 react-dom@19.3.1 playwright@1.66.0
npx --no-install playwright install chromium --only-shell
node prepare.mjs
npx --no-install dsh-ui audit case.json --trust
```

用例加载本目录 preview.html 和 client.js。核对报告的 rows[].resources 中 client.js 的 SHA-256 与构建输出一致。预览只在当前页面模拟宿主和存储。刷新后重置，无法验证真实权限、跨槽共享、后端写入、重启或卸载。开发用的 .preview-host.js 和 .preview-manifest.json 不随插件打包。

## 宿主接入

目标 SDK 为 0.3.0-rc.4。更换示例标识、接入业务和更新 case.json 后，使用 npm pack 核对文件清单，在独立宿主完成安装、启用、实际操作、重启和卸载验证。
