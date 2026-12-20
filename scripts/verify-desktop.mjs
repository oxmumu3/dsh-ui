// Optional macOS acceptance run. Only touches a disposable, authenticated desktop build's test profile.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const app = resolve(process.argv[2]),
  packages = resolve(process.argv[3]);
execFileSync('codesign', ['--verify', '--strict', app]);
const ver = execFileSync(
  'plutil',
  ['-extract', 'CFBundleShortVersionString', 'raw', join(app, 'Contents/Info.plist')],
  { encoding: 'utf8' },
).trim();
const expectedVersion = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
).version;
const sdk = JSON.parse(
  readFileSync(new URL('../registry.json', import.meta.url), 'utf8'),
).hostContractVersion;
assert.equal(ver, sdk, 'Run the matching signed desktop build for this SDK contract');
const home = mkdtempSync(join(tmpdir(), 'dsh-ui-desktop-'));
console.log({ home, ver, expectedVersion });
const profile = join(home, 'dsh/profiles/desktop');
const file = join(profile, 'package.json');
const env = {
  HOME: home,
  CFFIXED_USER_HOME: home,
  LANG: 'en_US.UTF-8',
  PATH: process.env.PATH,
  DSH_HOME: join(home, 'dsh'),
  DSH_AGENTS_HOME: join(home, 'agents'),
  DSH_TELEMETRY_DISABLED: '1',
  DSH_DESKTOP_DIAGNOSTIC_FILE: join(home, 'desktop.json'),
  DSH_DESKTOP_UPDATE_JOURNAL_DIR: join(home, 'logs'),
  XDG_CONFIG_HOME: join(home, 'config'),
  XDG_CACHE_HOME: join(home, 'cache'),
  XDG_DATA_HOME: join(home, 'data'),
  TMPDIR: join(home, 'tmp'),
};
for (const dir of [profile, env.TMPDIR, env.DSH_AGENTS_HOME]) mkdirSync(dir, { recursive: true });
const base = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app'];
const write = (data) => writeFileSync(file, JSON.stringify(data, null, 2));
const read = () => JSON.parse(readFileSync(file, 'utf8'));
write({ name: 'dsh-profile-desktop', private: true, dsh: { profile: { bundles: base } } });
for (const f of ['cordis.yml', 'cordis.patch.yml']) writeFileSync(join(profile, f), '[]\n');
writeFileSync(
  join(profile, 'pnpm-workspace.yaml'),
  'packages:\n  - .\nnodeLinker: hoisted\nautoInstallPeers: false\n',
);
function cli(...args) {
  const stdout = execFileSync(
    join(app, 'Contents/Resources/runtime/cli/bin/dsh'),
    ['plugin', '--profile', 'desktop', ...args],
    { cwd: home, env, timeout: 120000, encoding: 'utf8' },
  );
  console.log(stdout.slice(-460));
  return stdout;
}
const tarballs = readdirSync(packages)
  .filter((f) => f.startsWith('local-dsh-') && f.endsWith(`-${expectedVersion}.tgz`))
  .map((f) => join(packages, f));
assert.equal(tarballs.length, 4);
cli('add', ...tarballs, '--ignore-scripts');
const installed = read();
const names = Object.keys(installed.dependencies).filter((n) => n.startsWith('@local/'));
assert.equal(names.length, 4);
installed.dsh.profile.bundles = [...base, ...names];
write(installed);
const listOut = cli('list');
assert.doesNotMatch(listOut, /不兼容|incompatible/i);
const noNetwork = 'http://127.0.0.1:1';
async function boot(n) {
  const data = join(home, 'electron');
  const portFile = join(data, 'DevToolsActivePort');
  const old = existsSync(portFile) ? readFileSync(portFile, 'utf8') : '';
  const child = spawn(
    join(app, 'Contents/MacOS/DeepSeek Harness'),
    [
      '--user-data-dir=' + data,
      '--remote-debugging-port=0',
      '--remote-debugging-address=127.0.0.1',
      '--proxy-server=' + noNetwork,
      '--disable-background-timer-throttling',
    ],
    {
      cwd: home,
      env: {
        ...env,
        HTTP_PROXY: noNetwork,
        HTTPS_PROXY: noNetwork,
        NO_PROXY: 'localhost,127.0.0.1',
        NODE_USE_ENV_PROXY: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  const exited = new Promise((r) => child.once('exit', r));
  let log = '';
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', (buf) => (log = (log + buf).slice(-50000)));
  let browser;
  try {
    for (let i = 0; i < 240; i++) {
      if (child.exitCode !== null) throw Error('Desktop exited ' + child.exitCode);
      if (existsSync(portFile) && readFileSync(portFile, 'utf8') !== old) break;
      await sleep(250);
    }
    const address = readFileSync(portFile, 'utf8');
    assert.notEqual(address, old);
    browser = await chromium.connectOverCDP('http://127.0.0.1:' + Number(address.split('\n')[0]));
    const ctx = browser.contexts()[0];
    let page;
    for (let i = 0; i < 360; i++) {
      page = ctx.pages().find((p) => p.url().startsWith('dsh-app://app/'));
      if (page) break;
      await sleep(250);
    }
    assert(page);
    page.on('pageerror', (e) => (log += '\n' + e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') log += '\n' + m.text().slice(0, 800);
    });
    await page.waitForFunction(() => !!globalThis.__DSH_BOOT__?.entries, null, { timeout: 90000 });
    const loaded = await page.evaluate(() =>
      globalThis.__DSH_BOOT__.entries.map((e) => e.id).filter((id) => id.startsWith('@local/')),
    );
    console.log('loaded', loaded);
    await sleep(3500);
    console.log('boot', n, (await page.locator('body').innerText()).slice(0, 280));
    await page.screenshot({ path: join(home, 'start-' + n + '.png') });
    if (n === 3) {
      assert.deepEqual(loaded, []);
      assert.equal(await page.getByText('规则检查示例', { exact: true }).count(), 0);
      console.log('No template clients or navigation entries after uninstall and cold start');
      return;
    }
    assert.deepEqual(loaded.sort(), names.slice().sort());
    const button = page
      .locator('button,[role=button],a')
      .filter({ hasText: '规则检查示例' })
      .or(page.locator('[aria-label="规则检查示例"]'))
      .first();
    await button.click({ timeout: 35000 });
    const panel = page.locator('[data-slot="main"].check-inspector');
    await panel.getByText('检查规则', { exact: true }).click({ timeout: 12000 });
    if (n === 1) {
      await panel.getByRole('radio', { name: '异常' }).click({ timeout: 6000 });
      assert.equal(await panel.locator('[data-item]').count(), 1);
      await panel.getByText('应用 1 项变更').click();
    }
    await panel.getByRole('status').getByText('变更已生效', { exact: true }).waitFor({ timeout: 5000 });
    assert.equal(await panel.getByText('应用 1 项变更').count(), 0);
    if (n === 2) await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({ path: join(home, 'verified-' + n + '.png') });
    const menu = page.getByText(/^(更多|More)$/i).last();
    const settingsBtn = page.getByText(/^(设置|Settings)$/i).last();
    if (!(await settingsBtn.isVisible())) await menu.click({ timeout: 5000 });
    await settingsBtn.click({ timeout: 5000 });
    const sw = page
      .locator('.check-inspector[data-slot="settings.section"]')
      .getByRole('switch', { name: '只看异常', exact: true });
    try {
      await sw.waitFor({ timeout: 2500 });
    } catch {
      await page.getByText('规则检查示例', { exact: true }).last().click({ timeout: 5000 });
      await sw.waitFor({ timeout: 5000 });
    }
    assert.equal(await sw.getAttribute('aria-checked'), n === 1 ? 'false' : 'true');
    if (n === 1) {
      await sw.click();
      await page.getByText('偏好已保存', { exact: true }).waitFor({ timeout: 4000 });
      assert.equal(await sw.getAttribute('aria-checked'), 'true');
    }
    await page.screenshot({ path: join(home, 'settings-' + n + '.png') });
    console.log('boot ' + n + ' verified', { settingsVerified: true });
  } catch (err) {
    if (browser) {
      const p = browser
        .contexts()[0]
        .pages()
        .find((p) => p.url().startsWith('dsh-app://app/'));
      if (p) console.log('Last visible controls:', (await p.locator('body').innerText()).slice(-620));
    }
    throw err;
  } finally {
    writeFileSync(join(home, 'run-' + n + '.log'), log.replace(/token=[^\s]+/g, 'token=[redacted]'));
    console.log(
      log
        .split('\n')
        .filter((line) => line.includes('starter') || line.includes('inspector'))
        .join('\n')
        .slice(-800),
    );
    if (browser)
      await Promise.race([
        browser
          .newBrowserCDPSession()
          .then((s) => s.send('Browser.close'))
          .catch(() => {}),
        sleep(1200),
      ]);
    await Promise.race([exited, sleep(2500)]);
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    await Promise.race([exited, sleep(4000)]);
    if (child.exitCode === null && child.signalCode === null) {
      console.log('Finalizing isolated test child after quit timeout');
      child.kill('SIGKILL');
      await exited;
    }
  }
}
try {
  await boot(1);
  await boot(2);
} finally {
  const clean = read();
  clean.dsh.profile.bundles = base;
  write(clean);
  cli('remove', ...names);
  for (const name of names) assert(!read().dependencies?.[name]);
  console.log('isolated uninstall OK');
}
await boot(3);
