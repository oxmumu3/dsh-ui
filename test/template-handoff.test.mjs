import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cmdTemplate, registry, update } from '../bin/source.mjs';

test('each template has its own editable entry and case, with no writes on dry run or update conflict', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dui-edit-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const { id, slot } of registry.templates) {
    const dir = path.join(root, id);
    const options = { prefix: 'check' };
    cmdTemplate(id, dir, { ...options, 'dry-run': true });
    assert(!fs.existsSync(dir));
    cmdTemplate(id, dir, options);
    const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
    const spec = JSON.parse(read('case.json'));
    assert.equal(spec.html, 'preview.html');
    assert.equal(JSON.parse(read('dsh-ui.config.json')).slot, slot);
    assert.match(read('preview.html'), /src="\.\/client\.js"/);
    assert.match(read('tasks/inspector/client.js'), /check-root/);
    assert.match(read('tasks/inspector/model.js'), /demoAdapter/);
    assert.match(read('prepare.mjs'), /esbuild/);
    assert.ok(
      spec.steps.some(
        (s) =>
          s.action === 'text' &&
          s.value ===
            (slot === 'actionCards'
              ? '已记录确认'
              : slot === 'settings.section'
                ? '偏好已保存'
                : '变更已生效'),
      ),
    );
    const file = 'tasks/inspector/view.js';
    fs.appendFileSync(path.join(dir, file), '\n// local edit\n');
    assert.deepEqual(update({ dir }).conflicts, [file]);
    assert.throws(() => update({ dir, apply: true }), /Local edits preserved/);
    assert.match(read(file), /local edit/);
  }
});
