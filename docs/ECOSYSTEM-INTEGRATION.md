# 创造模式与独立插件接入

发现好插件负责找现成插件、引导创造流程。插件开发经验库负责宿主开发经验和踩坑记录。dsh-ui 可以独立提供界面源码和验收反馈。此处只约定调用方式，不会安装额外插件，也没有修改另外两个项目。

| 任务 | 调用 | 结果 |
| --- | --- | --- |
| 选择 | `dsh-ui context inspector --slot main` | dsh-ui/context/1，包含样例入口、依赖、工厂、限制和验收路径 |
| 预览 | `dsh-ui template main-workbench ./sample --dry-run` | 要写入的文件和摘要 |
| 静态检查 | `dsh-ui check ./sample` | dsh-ui/static/1，含文件与行号。interaction 恒为 not-tested |
| 行为验证 | `dsh-ui audit case.json --trust` | dsh-ui/audit/1，含浏览器版本、源摘要、各宽度、首个失败步骤、期望、观察、修复提示和复跑参数 |

退出值 0 表示该项通过，1 表示发现问题，2 表示配置、环境或命令错误。无法启动浏览器不能记成通过。context 与 audit 的 JSON 可由其他工具直接消费。

## 让自己的插件参加验证

1. 在自己项目里安装开发依赖 `npm install -D playwright@1.66.0`，再运行 `npx playwright install chromium --only-shell`。准备能独立运行的本地 HTML，引用文件也放在用例目录内。
2. 在同目录保存下列 case.json，替换选择器和预期。也可以直接参考 [检查器用例](inspector.case.json)。
3. 只对已审阅可信的本地代码运行 `dsh-ui audit case.json --trust`。程序以临时浏览器上下文加载本地资源，拦截外部页面请求，不上传项目。浏览器不是不可信代码的安全沙箱。报告可能包含界面文字，分享前请脱敏。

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

操作包括 click、press、select、fill。断言包括 visible、absent、count、text（包含）、attr（另给 name）和 focus。inspect 针对可见元素检查水平与垂直溢出，也可写在任意步骤上。firstFailure 只代表输入次序中的第一个失败宽度，断点需要继续缩小范围验证。被省略号裁剪的项目同时列入 review，是否造成业务歧义留给人判断。

## 一次修复的边界

保留原始失败样例、caseHash 和原始证据。以筛选为例，先断言行数，再确认剩余对象。只改列表的数据来源，保留原选择器与预期，重跑相同用例。拒绝移除失败断言。若问题在数据权限、宿主版本或撤销能力，交给对应业务处理，不用视觉反馈掩盖。

贡献失败样例时请提供最小无隐私 HTML、用例、宿主与 SDK 版本、槽位、复现操作、正确结果和可选署名。
