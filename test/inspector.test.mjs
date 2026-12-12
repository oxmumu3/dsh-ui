import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cmdAdd, cmdInit, update } from '../bin/source.mjs';
import { createInspector, demoAdapter } from '../tasks/inspector/model.js';
import { validate } from '../bin/audit.mjs';

test('lost receipt, multiple observers, stale read and remount never re-submit', async () => {
  const a = demoAdapter({ delay: 1, fault: () => 'lost' });
  const write = a.apply;
  let writes = 0;
  a.apply = (...args) => {
    writes++;
    return write(...args);
  };
  const store = createInspector(a, { preview: true });
  const events = [],
    more = [];
  const off = store.subscribe((s) => events.push(s.phase));
  store.subscribe((s) => more.push(s.phase));
  await Promise.all([store.apply(), store.apply(), store.check()]);
  assert.deepEqual(events, ['applying', 'unknown']);
  const lookup = a.lookup;
  a.lookup = async () => ({ ...(await lookup()), id: 'unrelated' });
  await store.lookup();
  assert.equal(store.get().phase, 'unknown');
  off();
  a.lookup = lookup;
  await store.lookup();
  await store.apply();
  assert.equal(more.at(-1), 'done');
  assert.equal(events.at(-1), 'unknown');
  const reopened = createInspector(a);
  await reopened.check();
  assert.equal(reopened.get().phase, 'done');
  assert.equal(writes, 1);
});
test('failed read, save and compare-and-set conflict are recoverable', async () => {
  let fault = 'offline';
  const store = createInspector(demoAdapter({ delay: 1, fault: () => fault }));
  await store.check();
  assert.equal(store.get().phase, 'failed');
  store.setPreference(true);
  assert.equal(store.get().preference, false);
  fault = 'conflict';
  await store.check();
  await store.apply();
  assert.equal(store.get().phase, 'conflict');
  fault = 'none';
  await store.check();
  await store.apply();
  assert.equal(store.get().phase, 'done');
});
test('dry run and conflicting local changes prevent writes even in a batch', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copy-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  cmdInit({ dir, prefix: 'dui-qa', flavor: 'dom' });
  cmdAdd(['execution-trace'], { dir });
  const file = path.join(dir, 'src-ui/status-indicator.js');
  assert.match(fs.readFileSync(file, 'utf8'), /dui-qa-status/);
  fs.appendFileSync(file, '// mine');
  assert.deepEqual(update({ dir }).conflicts, ['src-ui/status-indicator.js']);
  assert.throws(() => cmdAdd(['button'], { dir }), /preserved/);
  assert.throws(() => update({ dir, apply: true }), /preserved/);
  assert(!fs.existsSync(path.join(dir, 'src-ui/button.js')));
  assert(fs.readFileSync(file, 'utf8').endsWith('// mine'));
  fs.symlinkSync(file, path.join(dir, 'src-ui/button.js'));
  assert.throws(() => cmdAdd(['button'], { dir }), /Symlink/);
});
test('no false green for cases with no assertions or no widths', () => {
  assert.throws(() => validate({ html: 'test.html', steps: [], widths: [300] }));
  assert.throws(() =>
    validate({ html: 'test.html', steps: [{ action: 'visible', selector: 'button' }], widths: [] }),
  );
});
