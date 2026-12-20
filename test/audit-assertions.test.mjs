import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { audit, scan, validate } from '../bin/audit.mjs';

const hash = (body) => createHash('sha256').update(body).digest('hex');
const spec = (steps) => ({ html: 'fixture.html?sample', widths: [320], steps });

function fixture(t, body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-audit-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const html = '<!doctype html><meta charset="utf-8">' + body;
  const entry = path.join(dir, 'fixture.html');
  const file = path.join(dir, 'test.case.json');
  fs.writeFileSync(entry, html);
  return {
    html,
    entry,
    run(steps) {
      fs.writeFileSync(file, JSON.stringify(spec(steps)));
      return audit(file, { trust: true });
    },
  };
}

test('rejects ambiguous text matching and malformed value assertions', () => {
  const base = { action: 'text', selector: '#x', value: 'ok' };
  assert.throws(() => validate(spec([{ ...base, match: 'maybe' }])), /match/);
  assert.throws(() => validate(spec([{ ...base, action: 'value', match: 'contains' }])), /match/);
  assert.throws(() => validate(spec([{ ...base, action: 'value', value: 1 }])), /value/);
  assert.throws(() => validate(spec([{ ...base, value: '   ' }])), /value/);
  assert.throws(() => validate(spec([{ action: 'absent', selector: '#x', value: false }])), /value/);
});

test('text defaults to exact: ten writes never count as one', async (t) => {
  const f = fixture(t, '<span id="writes">10</span>');
  const result = await f.run([{ action: 'text', selector: '#writes', value: '1' }]);
  assert.equal(result.ok, false);
  assert.equal(result.firstFailure, 320);
  assert.match(result.rows[0].failed.actual, /10/);
});

test('explicit partial phrase matching does not loosen the next status assertion', async (t) => {
  const f = fixture(t, '<div id="result">未确认是否已生效</div>');
  const result = await f.run([
    { action: 'text', selector: '#result', value: '未确认', match: 'contains' },
    { action: 'text', selector: '#result', value: '已生效', match: 'exact' },
  ]);
  assert.equal(result.ok, false);
  assert.equal(result.rows[0].failed.index, 1);
  assert.match(result.rows[0].failed.actual, /未确认是否已生效/);
});

test('value compares live input, textarea and select properties, including the empty string', async (t) => {
  const f = fixture(
    t,
    '<input id="i" value="weekly"><textarea id="t">old</textarea>' +
      '<select id="s"><option value="a">Alpha</option><option value="b">Beta</option></select>',
  );
  const result = await f.run([
    { action: 'fill', selector: '#i', value: '' },
    { action: 'value', selector: '#i', value: '' },
    { action: 'fill', selector: '#t', value: ' daily ' },
    { action: 'value', selector: '#t', value: ' daily ' },
    { action: 'select', selector: '#s', value: 'b' },
    { action: 'value', selector: '#s', value: 'b' },
  ]);
  assert.equal(result.ok, true, JSON.stringify(result.rows));
});

test('matching data-current cannot hide a stale input', async (t) => {
  const f = fixture(t, '<input id="i" data-current="weekly" value="daily">');
  const result = await f.run([{ action: 'value', selector: '#i', value: 'weekly' }]);
  assert.equal(result.ok, false);
  assert.match(result.rows[0].failed.actual, /daily/);
});

test('hidden matches never count or supply evidence, including a transparent parent', async (t) => {
  const f = fixture(
    t,
    '<button class="row">one</button><button hidden class="row">two</button>' +
      '<div style="opacity:0"><button class="row" id="old">three</button></div>',
  );
  const result = await f.run([
    { action: 'count', selector: '.row', value: 1 },
    { action: 'text', selector: '.row', value: 'one' },
    { action: 'absent', selector: '#old' },
    { action: 'text', selector: '#old', value: 'three' },
  ]);
  assert.equal(result.ok, false);
  assert.equal(result.rows[0].failed.index, 3);
  assert.match(result.rows[0].failed.actual, /hidden|visible/i);
});

test('layout failure points at the first bad step and names the affected element', async (t) => {
  const f = fixture(t, '<div id="clip" style="width:10px;overflow:hidden;white-space:nowrap">too long</div>');
  const result = await f.run([
    { action: 'visible', selector: '#clip', inspect: ['#clip'] },
    { action: 'text', selector: '#clip', value: 'other' },
  ]);
  assert.equal(result.ok, false);
  assert.equal(result.rows[0].failed.index, 0);
  assert.match(result.rows[0].failed.actual, /overflow.*#clip|#clip.*overflow/);
});

test('an initial script error is attributed to loading before the first step', async (t) => {
  const f = fixture(t, '<p>Ready</p><script>throw Error("load failed")</script>');
  const result = await f.run([{ action: 'text', selector: 'p', value: 'Ready' }]);
  assert.equal(result.ok, false);
  assert.equal(result.rows[0].failed.index, -1);
  assert.match(result.rows[0].failed.actual, /load failed/);
});

test('scan refuses partially invalid widths instead of silently reporting fewer checks', async (t) => {
  const f = fixture(t, '<p>ready</p>');
  await assert.rejects(
    () => scan(f.entry, { trust: true, widths: '320,760px', themes: 'light' }),
    /viewport widths/,
  );
});

test('relative source and resource digests identify the artifact and rerun keeps the tested dimensions', async (t) => {
  const js = 'document.querySelector("p").textContent = "ready"';
  const f = fixture(t, '<p></p><script src="main.js"></script>');
  fs.writeFileSync(path.join(path.dirname(f.entry), 'main.js'), js);
  const steps = [{ action: 'text', selector: 'p', value: 'ready' }];
  const result = await f.run(steps);
  assert.equal(result.ok, true, JSON.stringify(result.rows));
  assert.equal(result.schema, 'dsh-ui/audit/2');
  assert.equal(result.caseHash, hash(JSON.stringify(spec(steps))));
  assert.equal(result.source, 'fixture.html?sample');
  const report = await scan(f.entry, { trust: true, widths: '320', themes: 'light' });
  assert.equal(report.source, 'fixture.html');
  assert.deepEqual(report.rerun, [
    'dsh-ui',
    'scan',
    f.entry,
    '--trust',
    '--widths',
    '320',
    '--themes',
    'light',
  ]);
  for (const evidence of [result, report]) {
    assert.equal(evidence.scope, 'local-browser-only');
    assert.equal(evidence.htmlHash, hash(f.html));
    assert.equal(evidence.rows[0].resources['fixture.html'], evidence.htmlHash);
    assert.equal(evidence.rows[0].resources['main.js'], hash(js));
  }
});

test('text accepts results displayed in a form field, never the stale default value', async (t) => {
  const f = fixture(
    t,
    '<textarea id="note">weekly</textarea>' +
      '<input readonly id="file" value="合同-修订稿.pdf" data-current="other">',
  );
  const result = await f.run([
    { action: 'text', selector: '#file', value: '合同-修订稿.pdf' },
    { action: 'fill', selector: '#note', value: 'daily' },
    { action: 'text', selector: '#note', value: 'daily' },
    { action: 'text', selector: '#note', value: 'weekly' },
  ]);
  assert.equal(result.ok, false);
  assert.equal(result.rows[0].failed.index, 3);
  assert.match(result.rows[0].failed.actual, /daily/);
});

test('a missing local script fails even when static page text matches', async (t) => {
  const f = fixture(t, '<p>ready</p><script src="missing.js"></script>');
  const result = await f.run([{ action: 'text', selector: 'p', value: 'ready' }]);
  assert.equal(result.ok, false);
  assert.match(result.rows[0].failed.actual, /missing.js/);
});
