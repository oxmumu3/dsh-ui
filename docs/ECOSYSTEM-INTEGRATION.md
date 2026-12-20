# 创造模式与独立插件接入

## 在创造模式里直接提需求

[发现好插件 0.17.2+](https://github.com/oxmumu3/dsh-plugin-finder/releases) 提供组件和静态检查。经核对，0.17.5 内置 dsh-ui 2.5.0。开启「创造模式经验」，在创造模式里说「帮我做个右栏阅读清单，能筛选未读、按回车标记已读，窄窗口里也能用」。无需另外安装 dsh-ui。只做后台功能时跳过界面流程。

在支持按会话提供工具的本地工作区里，Agent 按以下方式处理插件界面。

1. 确认真实槽位和插件清单。新界面调用 `finder_creator_ui` 的 `prepare`，按主面板、右栏、行动卡或设置页选取组件。Agent 仍需把工厂、两份样式表和根类接到真实入口。生成器保留本地改动，已有界面可直接调用 `check`。
2. 在同一会话绑定目录后，调用 `finder_creator_step` 记录搭架子、加功能和验证进度时，Finder 会重新检查源码。按相对路径、行号和规则修复，再检查同一目录。
3. 分开报告静态检查、交互和宿主验证。`passed` 只说明本次扫描未发现规则问题，`issues` 表示有待修复项，`not-tested` 表示未完成检查。还要在窄屏上操作一次，并核实重启后的效果。

Agent 可能跳过工具。若宿主只支持文字提示，或会话没有检查回执，可查 [经验库速查](https://github.com/oxmumu3/dsh-plugin-lessons/blob/main/QUICK.md) 和 [检查证据说明](https://github.com/oxmumu3/dsh-plugin-lessons/blob/main/entries/dsh-ui-check-evidence.md)，按下表在有权限的项目中自行验证。Finder 不会自动运行项目代码或浏览器用例。

## 独立使用 CLI

| 任务 | 调用 | 结果 |
| --- | --- | --- |
| 选择 | `dsh-ui context inspector --slot main` | dsh-ui/context/1，包含样例入口、依赖、工厂、限制和验收路径 |
| 预览 | `dsh-ui template main-workbench ./sample --dry-run` | 要写入的文件和摘要 |
| 静态检查 | `dsh-ui check ./sample` | dsh-ui/static/1，含文件与行号。interaction 恒为 not-tested |
| 零配置体检 | `dsh-ui scan ./sample/index.html --trust` | dsh-ui/scan/1，无需手写 case.json，自动测 5 宽度 × 明暗双主题（溢出、裁剪、省略号审阅、缺无障碍名、WCAG 对比度、JS 报错） |
| 行为验证 | `dsh-ui audit case.json --trust` | dsh-ui/audit/2，含浏览器版本、源摘要、各宽度、首个失败步骤、期望、观察、修复提示和复跑参数 |

退出值 0 表示该项通过，1 表示发现问题，2 表示配置、环境或命令错误。无法启动浏览器不能记成通过。context、scan 与 audit 的 JSON 可由其他工具直接消费。

## 从模板生成的项目

在安装了 2.6.0 的父项目中，按[新建插件](../README.md#新建插件)准备开发依赖并审阅代码，执行 `node ./sample/prepare.mjs` 和 `npx --no-install dsh-ui audit ./sample/case.json --trust`。脚本把本地源码构建成 `client.js`。每次构建记录模板目录内参与打包的模块、样式、配置、预览脚本和交付脚本摘要。设置 `generatedClient: true` 的模板用例会在执行前核对这些文件。未运行构建或输入过期时报告环境错误，不可当作验收通过。目录外依赖、真实后端与权限另验。

`scope` 标识本地浏览器验证，`source` 是用例目录下的页面，`caseHash` 记录用例内容，`htmlHash` 记录页面，`rows[].resources` 记录各宽度实际加载的文件。模板报告额外提供 `clientHash`。切换模板后，应使用新目录内的用例。仓库演示的结果无法代替此步骤。

## 让自己的插件参加验证

1. 在自己项目里安装开发依赖 `npm install -D playwright@1.66.0`，再运行 `npx playwright install chromium --only-shell`。准备能独立运行的本地 HTML，引用文件也放在用例目录内。
2. **零配置快速体检**：先直接运行 `npx --no-install dsh-ui scan ./index.html --trust`（可用 `--widths 320,760` 或 `--themes light,dark` 缩小范围），先清掉窄栏溢出、暗黑对比度和无名按钮。
3. **补业务交互断言**：在同目录保存下列 `case.json`，替换选择器和预期（也可以直接参考 [检查器用例](inspector.case.json)），再跑 `npx --no-install dsh-ui audit case.json --trust`。
4. 只对已审阅可信的本地代码运行 `scan` 或 `audit`。程序以临时浏览器上下文加载本地资源，拦截外部页面请求，不上传项目。浏览器不是不可信代码的安全沙箱。报告可能包含界面文字，分享前请脱敏。

```json
{
  "html": "index.html",
  "widths": [300, 320, 480, 560, 1080],
  "steps": [
    {"action": "click", "selector": "#errors"},
    {"action": "count", "selector": ".row", "value": 1},
    {"action": "text", "selector": ".row", "value": "冲突"}
  ],
  "inspect": [".path"]
}
```

操作包括 click、press、select、fill。断言包括 visible、absent、count、text、value、attr（另给 name）和 focus。count 只计渲染可见的匹配项，absent 要求无可见匹配。可见元素可能位于需要滚动的位置。

从 audit/1 迁移时留意 `text` 默认去除两端空白并匹配完整内容。输入框和选择框按当前值判断，`value` 仅接受表单控件并保留空白。只有明确需要片段时才给 `text` 加 `"match": "contains"`。例如写入次数 10 不应满足预期 1，“尚未确认是否已生效”也不能证明“已生效”。加载阶段错误的步骤编号为 -1，操作从 0 编号。

inspect 针对可见元素检查水平与垂直溢出，也可写在任意步骤上。firstFailure 只代表输入次序中的第一个失败宽度，断点需要继续缩小范围验证。被省略号裁剪的项目同时列入 review，是否造成业务歧义留给人判断。

## 一次修复的边界

保留原始失败样例、caseHash 和原始证据。以筛选为例，先断言行数，再确认剩余对象。只改列表的数据来源，保留原选择器与预期，重跑相同用例。拒绝移除失败断言。若问题在数据权限、宿主版本或撤销能力，交给对应业务处理，不用视觉反馈掩盖。

贡献失败样例时请提供最小无隐私 HTML、用例、宿主与 SDK 版本、槽位、复现操作、正确结果和可选署名。
