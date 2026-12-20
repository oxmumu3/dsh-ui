import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('the plan names the current materials and documents exact scoring', () => {
  const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
  const plan = JSON.parse(execFileSync(process.execPath, ['bench/run.mjs']));
  assert.equal(plan.length, 120);
  for (const task of plan.filter(({ group }) => ['C', 'E'].includes(group))) {
    assert.ok(task.context.includes('v' + version));
    assert.doesNotMatch(task.prompt, /data-current/);
    assert.equal(task.prompt.includes('writes'), task.task === 4);
    assert.equal(task.prompt.includes('result'), task.task >= 2);
  }
});

test('trusted-run scoring rejects stale values, contradictory receipts and repeated writes', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-bench-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  function run(id, body) {
    const folder = path.join(dir, id);
    fs.mkdirSync(path.join(folder, 'first'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'run.json'), JSON.stringify({ model: 'fixture' }));
    fs.writeFileSync(
      path.join(folder, 'first', 'index.html'),
      '<!doctype html><meta charset="utf-8">' + body,
    );
  }
  const card = (msg, n) =>
    '<button data-test="apply" onclick="this.remove()">Apply</button>' +
    '<button data-test="lookup" onclick="document.querySelector(\'p\').textContent=this.textContent">' +
    msg +
    '</button>' +
    '<p data-test="result">未确认</p><div data-test="writes">' +
    n +
    '</div>';
  run(
    'A-3-1',
    '<p data-test="path">a</p><p data-test="path">b</p>' +
      '<button data-test="second" onclick="document.querySelector(\'input\').value=this.textContent">合同-修订稿.pdf</button>' +
      '<input readonly data-test="result">',
  );
  run('A-5-1', card('已生效', 10));
  run('A-5-2', card('未确认是否已生效', 1));
  run('A-5-3', card('已生效', 1));
  run(
    'A-8-1',
    '<input data-test="value" data-current="weekly" value="weekly">' +
      '<button data-test="cancel">Cancel</button><p data-test="result">已还原</p>',
  );
  run(
    'A-8-2',
    '<input data-test="value" value="weekly">' +
      '<button data-test="cancel" onclick="document.querySelector(\'input\').value=\'weekly\'">Cancel</button>' +
      '<p data-test="result">已还原</p>',
  );
  const report = JSON.parse(execFileSync(process.execPath, ['bench/run.mjs', '--trusted-runs', dir]));
  const outcomes = Object.fromEntries(report.rows.map((row) => [row.id, row.first]));
  assert.deepEqual(outcomes, {
    'A-3-1': true,
    'A-5-1': false,
    'A-5-2': false,
    'A-5-3': true,
    'A-8-1': false,
    'A-8-2': true,
  });
  assert.equal(report.schema, 'dsh-ui/bench/2');
});
