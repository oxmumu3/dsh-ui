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
  const list = cli('list');
  assert.equal(list.version, expectedVersion);
  assert.equal(list.templates.length, 4);
  assert.equal(cli('context', 'inspector', '--slot', 'main').templates.length, 1);
  cli('init', '--flavor', 'dom', '--prefix', 'demo');
  cli('add', 'execution-trace');
  const api = await import(pathToFileURL(path.join(temp, 'src-ui/index.js')));
  assert.equal(typeof api.createStatusIndicator, 'function');
  assert.equal(typeof api.createExecutionTrace, 'function');
  for (const name of list.templates) {
    cli('template', name, name, '--prefix', 'check');
    const dir = path.join(temp, name);
    const result = pack(dir);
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
