import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const expectedVersion = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-consumer-'));
const out = path.resolve(process.env.DUI_PACK_DIR || temp);
const run = (cmd, args, cwd = temp) =>
  execFileSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    timeout: 120000,
    env: {
      ...process.env,
      npm_config_cache: path.join(temp, 'cache'),
      npm_config_offline: 'true',
      npm_config_ignore_scripts: 'true',
    },
  });
function pack(dir) {
  const [metadata] = JSON.parse(run('npm', ['pack', '--json', '--pack-destination', out], dir));
  const file = path.join(out, metadata.filename);
  console.log(
    metadata.name,
    metadata.version,
    createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
  );
  return { file, entries: metadata.files.map((f) => f.path) };
}
try {
  fs.mkdirSync(out, { recursive: true });
  const { file, entries } = pack(process.cwd());
  assert(entries.includes('docs/index.html'));
  assert(entries.includes('docs/playground.html'));
  fs.writeFileSync(path.join(temp, 'package.json'), '{"private":true,"type":"module"}');
  run('npm', ['install', '--ignore-scripts', '--no-fund', '--no-audit', '--offline', file]);
  const cli = (...args) => JSON.parse(run(path.join(temp, 'node_modules/.bin/dsh-ui'), args));
  assert.equal(run(path.join(temp, 'node_modules/.bin/dsh-ui'), ['--version']).trim(), expectedVersion);
  const list = cli('list');
  assert.equal(list.version, expectedVersion);
  assert.equal(list.templates.length, 4);
  assert.equal(cli('context', 'inspector', '--slot', 'main').templates.length, 1);
  cli('init', '--flavor', 'dom', '--prefix', 'demo');
  cli('add', 'execution-trace');
  const api = await import(pathToFileURL(path.join(temp, 'src-ui/index.js')));
  assert.equal(typeof api.createStatusIndicator, 'function');
  assert.equal(typeof api.createExecutionTrace, 'function');
  // Install only test tooling into the consumer after testing a dependency-free install.
  for (const dependency of ['esbuild', 'react', 'react-dom', 'playwright'])
    fs.symlinkSync(
      path.resolve('node_modules', dependency),
      path.join(temp, 'node_modules', dependency),
      'junction',
    );
  const evidence =
    process.env.DUI_REPORT && path.join(path.dirname(path.resolve(process.env.DUI_REPORT)), 'consumer');
  function audit(name, expectPass, label = name) {
    let report;
    try {
      report = cli('audit', name + '/case.json', '--trust');
    } catch (e) {
      if (e.status !== 1 || expectPass) throw e;
      report = JSON.parse(e.stdout);
    }
    if (evidence) {
      fs.mkdirSync(evidence, { recursive: true });
      fs.writeFileSync(path.join(evidence, label + '.json'), JSON.stringify(report, null, 2) + '\n');
    }
    const digest = createHash('sha256')
      .update(fs.readFileSync(path.join(temp, name, 'client.js')))
      .digest('hex');
    assert.equal(report.ok, expectPass);
    assert.equal(report.scope, 'local-browser-only');
    assert.equal(report.source, 'preview.html');
    assert(report.rows.length > 0);
    for (const row of report.rows) {
      assert.equal(row.resources['client.js'], digest);
      assert.equal(row.ok, expectPass, JSON.stringify(row));
    }
    console.log(label, expectPass ? 'passed' : 'expected failure', digest);
    return report;
  }
  for (const name of list.templates) {
    cli('template', name, name, '--prefix', 'check');
    const dir = path.join(temp, name);
    const prepare = () => run(process.execPath, [name + '/prepare.mjs']);
    prepare();
    const pristine = cli('update', '--dir', name);
    assert.deepEqual(pristine.changes, []);
    assert.equal(cli('check', name).totalFindings, 0);
    const initial = audit(name, true);
    assert.equal(initial.clientHash, initial.rows[0].resources['client.js']);
    if (name === 'rightbar-inspector') {
      const view = path.join(dir, 'tasks/inspector/view.js');
      const saved = fs.readFileSync(view, 'utf8');
      assert.match(saved, /store\.lookup/);
      const wrongRow = saved.replace("row[2]!=='done'", "row[0]==='format'");
      assert.notEqual(wrongRow, saved);
      fs.writeFileSync(view, wrongRow);
      assert.throws(
        () => cli('audit', name + '/case.json', '--trust'),
        (e) => {
          if (evidence) fs.writeFileSync(path.join(evidence, 'stale.json'), e.stderr);
          return e.status === 2 && /prepare.mjs/.test(e.stderr);
        },
      );
      prepare();
      const misfiltered = audit(name, false, name + '-wrong-row');
      assert.match(JSON.stringify(misfiltered.rows), /directory/);
      fs.writeFileSync(view, saved.replace('store.lookup', '() => {}'));
      prepare();
      const broken = audit(name, false, name + '-broken');
      assert.match(JSON.stringify(broken.rows), /变更已生效/);
      // A successful upstream demo must never mask a broken consumer.
      const demo = cli('audit', 'node_modules/@oxmumu3/dsh-ui/docs/inspector.case.json', '--trust');
      assert(demo.ok);
      if (evidence) fs.writeFileSync(path.join(evidence, 'control.json'), JSON.stringify(demo, null, 2));
      fs.writeFileSync(view, saved);
      prepare();
      const restored = audit(name, true, name + '-restored');
      assert.equal(restored.clientHash, initial.clientHash);
      assert.equal(restored.caseHash, broken.caseHash);
      assert.equal(restored.caseHash, misfiltered.caseHash);
    }
    if (name === 'settings-section') {
      const model = path.join(dir, 'tasks/inspector/model.js');
      const saved = fs.readFileSync(model, 'utf8');
      const wrong = saved.replace(
        "key+'.prefs',JSON.stringify(value)",
        "key+'.prefs',JSON.stringify(!value)",
      );
      assert.notEqual(saved, wrong);
      fs.writeFileSync(model, wrong);
      prepare();
      const invalid = audit(name, false, name + '-wrong-value');
      assert.match(JSON.stringify(invalid.rows), /data-saved-preference/);
      fs.writeFileSync(model, saved);
      prepare();
      assert.equal(audit(name, true, name + '-restored').clientHash, initial.clientHash);
    }
    const result = pack(dir);
    assert(!result.entries.some((file) => /^(?:tasks|registry|preview|prepare|case|\.preview)/.test(file)));
    for (const required of [
      'tokens/dsh-tokens.css',
      'tokens/dsh-ui.css',
      'index.js',
      'client.js',
      'locale/en.json',
      'locale/zh.json',
      'cordis.patch.yml',
    ])
      assert(result.entries.includes(required), required);
    const js = fs.readFileSync(path.join(dir, 'client.js'), 'utf8');
    assert.match(js, /check-root/);
    assert.match(js, /style.textContent/);
    assert.doesNotMatch(js, /react\.production|react\.development|dui-root/);
  }
  console.log('Offline tarball, bin link, context, transitive imports, four packed templates OK');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
