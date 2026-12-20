import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cmdInit, cmdAdd, cmdTemplate } from '../bin/dsh-ui.mjs';
import { PRIMITIVES, TEMPLATES } from '../scripts/build-docs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('init + add (react & dom) rewrites prefixes cleanly and emits valid JS modules', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-cli-'));
  try {
    const reactDir = path.join(tmp, 'plugin-react');
    const initRes = cmdInit({ prefix: 'myp', flavor: 'react', dir: reactDir });
    assert.equal(initRes.ok, true);
    assert.ok(fs.existsSync(path.join(reactDir, 'src-ui/myp-tokens.css')));
    assert.ok(fs.existsSync(path.join(reactDir, 'src-ui/myp-ui.css')));

    const addReact = cmdAdd(['all'], { prefix: 'myp', flavor: 'react', dir: reactDir });
    assert.equal(addReact.copied.length, PRIMITIVES.length);

    for (const f of addReact.copied) {
      const p = path.join(reactDir, 'src-ui', f);
      const code = fs.readFileSync(p, 'utf8');
      assert.equal(/dui-/.test(code), false, `Leftover dui- prefix found in ${f}`);
      await import(pathToFileURL(p));

    }

    const api = await import(pathToFileURL(path.join(reactDir,'src-ui/index.js')));
    assert.equal(typeof api.createDshUiReact,'function');
    const domDir = path.join(tmp, 'plugin-dom');
    cmdInit({ prefix: 'dmk', flavor: 'dom', dir: domDir });
    const addDom = cmdAdd(['button', 'dialog'], { prefix: 'dmk', flavor: 'dom', dir: domDir });
    assert.deepEqual(addDom.copied, ['_dom.js', 'button.js', 'dialog.js']);
    const btnCssCheck = fs.readFileSync(path.join(domDir, 'src-ui/button.js'), 'utf8');
    assert.ok(btnCssCheck.includes('dmk-btn--base'));
    assert.equal(/dui-/.test(btnCssCheck), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('all 4 templates scaffold with matching zh/en locale keys and valid client JS syntax', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-tpl-'));
  try {
    for (const t of TEMPLATES) {
      const out = path.join(tmp, t.id);
      const res = cmdTemplate(t.id, out, { prefix: 'tp' });
      assert.equal(res.ok, true);
      assert.ok(fs.existsSync(path.join(out, 'tokens/dsh-tokens.css')));
      assert.ok(fs.existsSync(path.join(out, 'tokens/dsh-ui.css')));

      const zh = JSON.parse(fs.readFileSync(path.join(out, 'locale/zh.json'), 'utf8'));
      const en = JSON.parse(fs.readFileSync(path.join(out, 'locale/en.json'), 'utf8'));
      assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort(), `Locale mismatch in ${t.id}`);

      const syn = spawnSync(process.execPath, ['--check', path.join(out, 'client.js')], { encoding: 'utf8' });
      assert.equal(syn.status, 0, `client.js syntax error in ${t.id}: ${syn.stderr}`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('generated QUICK-UI.md stays strictly <= 10 KB', () => {
  const bytes = fs.statSync(path.join(ROOT, 'QUICK-UI.md')).size;
  assert.ok(bytes <= 10240, `QUICK-UI.md (${bytes}B) exceeds 10 KB Creator Mode budget`);
});

test('--version prints only the installed version so projects can gate 2.6 features', () => {
  const result = spawnSync(process.execPath, [path.join(ROOT, 'bin/dsh-ui.mjs'), '--version'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'))).version);
});

test('journey --check validates both prefix/trailing flag orders and rejects missing file', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-journey-cli-'));
  try {
    const cli = path.join(ROOT, 'bin/dsh-ui.mjs');
    // Bare `journey --check` in empty dir must exit 2 instead of scaffolding false green
    const missing = spawnSync(process.execPath, [cli, 'journey', '--check'], { cwd: tmp, encoding: 'utf8' });
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /Expected a journey\.json file for --check/);

    const badFile = path.join(tmp, 'bad.json');
    fs.writeFileSync(
      badFile,
      JSON.stringify({
        schema: 'dsh-ui/journey/1',
        slot: 'sidebar.right.pane.tab',
        commitment: 'local-reversible',
        firstOpen: 'real-or-labeled-sample',
        inheritedContext: ['host.theme'],
        inputs: [],
        dialogs: [{ reason: 'irreversible-consequence' }],
      }),
    );

    // Trailing `--check` after positional path must exit 1
    const trailing = spawnSync(process.execPath, [cli, 'journey', badFile, '--check'], { encoding: 'utf8' });
    assert.equal(trailing.status, 1, trailing.stdout);
    assert.equal(JSON.parse(trailing.stdout).ok, false);

    // Leading `--check <file>` must exit 1
    const leading = spawnSync(process.execPath, [cli, 'journey', '--check', badFile], { encoding: 'utf8' });
    assert.equal(leading.status, 1, leading.stdout);
    assert.equal(JSON.parse(leading.stdout).ok, false);

    // Default `./journey.json` picked up by bare `journey --check`
    execFileSyncSafe(cli, ['journey', '--slot', 'sidebar.right.pane.tab', '--out', path.join(tmp, 'journey.json')]);
    const cwdCheck = spawnSync(process.execPath, [cli, 'journey', '--check'], { cwd: tmp, encoding: 'utf8' });
    assert.equal(cwdCheck.status, 0, cwdCheck.stderr);
    assert.equal(JSON.parse(cwdCheck.stdout).ok, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

function execFileSyncSafe(cli, args) {
  const res = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr || res.stdout);
}
