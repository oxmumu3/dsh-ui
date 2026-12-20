// Independent probes. Generation runs in the caller's own agent, never on install.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { replay } from '../bin/audit.mjs';
const step = (action, id, value) => ({ action, selector: '[data-test="' + id + '"]', value });
const click = (id) => step('click', id);
const result = (value) => ({ ...step('text', 'result', value), match: 'exact' });
const count = (n) => step('count', 'item', n);
const tasks = [
  [
    'main',
    '筛选冲突。从 4 个 item 中只保留 2 个异常。errors 只看异常，all 恢复全部。',
    [count(4), click('errors'), count(2), click('all'), count(4)],
  ],
  [
    'main',
    '对比两份快照。open 展示 diff，按 Escape 关闭并聚焦 open。',
    [
      click('open'),
      step('visible', 'diff'),
      step('press', 'diff', 'Escape'),
      step('absent', 'diff'),
      step('focus', 'open'),
    ],
  ],
  [
    'right',
    '两条不同的长路径均放入 path。选择 second 后让 result 给出完整文件名 合同-修订稿.pdf。',
    [step('count', 'path', 2), click('second'), result('合同-修订稿.pdf')],
    ['path', 'result'],
  ],
  [
    'right',
    '单选视图 first、second，方向键移动焦点并激活。result 同步显示「待核对」。',
    [click('first'), step('press', 'first', 'ArrowRight'), step('focus', 'second'), result('待核对')],
  ],
  [
    'card',
    'apply 写入后丢失回执，result 提示「未确认」。lookup 读回，result 显示「已生效」。writes 是实际写入次数，完成后去掉 apply。',
    [
      click('apply'),
      result('未确认'),
      click('lookup'),
      result('已生效'),
      { ...step('text', 'writes', '1'), match: 'exact' },
      step('absent', 'apply'),
    ],
  ],
  [
    'card',
    '收到更新 replace 后旧卡失效。result 提示「已替代」，不得再显示 approve。',
    [step('visible', 'approve'), click('replace'), result('已替代'), step('absent', 'approve')],
  ],
  [
    'settings',
    '切换 toggle，save 首次失败，result 应显示「未保存」，重试后显示「偏好已保存」。',
    [click('toggle'), click('save'), result('未保存'), click('save'), result('偏好已保存')],
  ],
  [
    'settings',
    '修改 value，cancel 恢复默认值 weekly。result 提示「已还原」。',
    [
      step('fill', 'value', 'daily'),
      step('value', 'value', 'daily'),
      click('cancel'),
      result('已还原'),
      step('value', 'value', 'weekly'),
    ],
  ],
];
const materialVersion =
  'v' + JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const groups = {
  A: ['official'],
  B: ['official', 'v1'],
  C: ['official', materialVersion],
  D: ['official', 'finder', 'lessons'],
  E: ['official', 'finder', 'lessons', materialVersion],
};
const plan = Object.keys(groups).flatMap((group) =>
  tasks.flatMap(([slot, prompt], i) =>
    [1, 2, 3].map((repeat) => ({
      id: group + '-' + (i + 1) + '-' + repeat,
      group,
      repeat,
      task: i,
      slot,
      context: groups[group],
      prompt:
        prompt +
        (prompt.includes('result') ? 'result 只显示要求的文件名或状态原文。' : '') +
        (prompt.includes('writes') ? 'writes 只显示数字。' : '') +
        (prompt.includes('value') ? '输入框按实际值验收。' : '') +
        '提交自包含 index.html，控件用题中英文名作 data-test。不要依赖网络。',
    })),
  ),
);
// Keep the original shuffle seed independent of the material/scorer version.
const key = (id) =>
  createHash('sha256')
    .update('dsh-ui-2.5/' + id)
    .digest('hex');
plan.sort((a, b) => key(a.id).localeCompare(key(b.id)));
function probe({ task }) {
  const [slot, , steps, inspect] = tasks[task];
  return {
    html: 'index.html',
    widths: slot === 'main' ? [560, 1080] : [300, 480],
    steps,
    inspect: inspect?.map((id) => step('', id).selector),
  };
}
function score(rows) {
  return Object.fromEntries(
    Object.keys(groups).map((k) => {
      const group = rows.filter((r) => r.group === k),
        n = group.length;
      const first = group.filter((r) => r.first).length,
        final = group.filter((r) => r.final).length;
      const perSuccess = (field) =>
        final && group.every((r) => Number.isFinite(r[field]))
          ? group.reduce((sum, r) => sum + r[field], 0) / final
          : null;
      return [
        k,
        {
          expected: 24,
          observed: n,
          missing: 24 - n,
          first,
          final,
          tokenPerSuccess: perSuccess('tokens'),
          secondsPerSuccess: perSuccess('seconds'),
          humanTakeovers: group.filter((r) => r.takeover).length,
        },
      ];
    }),
  );
}
if (process.argv.includes('--self-test')) {
  assert.equal(new Set(plan.map((r) => r.id)).size, 120);
  assert.equal(score([]).E.missing, 24);
  const rows = plan.map((p) => ({ ...p, first: false, final: true, seconds: 2, tokens: 3 }));
  assert.deepEqual(score(rows).C, {
    expected: 24,
    observed: 24,
    missing: 0,
    first: 0,
    final: 24,
    tokenPerSuccess: 3,
    secondsPerSuccess: 2,
    humanTakeovers: 0,
  });
  console.log('120 assignments and scorer arithmetic checked using synthetic records. No model results.');
} else if (process.argv[2] === '--trusted-runs') {
  const dir = path.resolve(process.argv[3]);
  const rows = [];
  const browser = await chromium.launch();
  try {
    for (const assignment of plan) {
      const folder = path.join(dir, assignment.id);
      if (!fs.existsSync(folder)) continue;
      const meta = JSON.parse(fs.readFileSync(path.join(folder, 'run.json'), 'utf8'));
      const evidence = [];
      for (const stage of ['first', 'repair']) {
        const filename = path.join(folder, stage, 'index.html');
        if (!fs.existsSync(filename)) break;
        const report = await replay(browser, filename, probe(assignment));
        evidence.push(report);
        if (report.ok) break;
      }
      rows.push({
        ...assignment,
        first: evidence[0]?.ok ?? false,
        final: evidence.at(-1)?.ok ?? false,
        tokens: meta.tokens,
        seconds: meta.seconds,
        takeover: meta.takeover,
        model: meta.model,
        failure: !evidence.length ? meta.failure || 'no output' : undefined,
        evidence,
      });
    }
  } finally {
    await browser.close();
  }
  console.log(
    JSON.stringify(
      { schema: 'dsh-ui/bench/2', scope: 'local-browser-only', groups: score(rows), rows },
      null,
      2,
    ),
  );
} else console.log(JSON.stringify(plan, null, 2));
