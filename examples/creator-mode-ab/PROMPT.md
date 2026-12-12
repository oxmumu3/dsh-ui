# 同一筛选动作的回归测试

选择「异常」，列表应只留下冲突项。

- 历史故障保存在 [selection-only](../regressions/selection-only/client.js)。选中状态变化，列表仍保留已完成和待确认两行。
- [after-dsh-ui](after-dsh-ui/client.js) 由当前主面板模板生成。先检查，再筛选，断言剩余对象与状态。
- `npm run verify:playground` 在每个样本独立的浏览器上下文中加载同一 React 版本，真实点击并读取结果。两个样本的数据并不相同，不能据此推断模型生成质量。
- before-raw 只用于旧静态规则演示。有关模型生成的对照方案见 [实验协议](../../bench/README.md)。
