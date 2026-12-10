/**
 * Headless Chrome E2E verification & @2x screenshot capture for docs/playground.html.
 * Loads via page.setContent(html) on about:blank to mirror srcdoc iframe security constraints.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLAYGROUND = path.join(ROOT, 'docs', 'playground.html');
const SHOTS_DIR = path.join(ROOT, 'docs', 'screenshots');

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    'playwright',
    path.join(os.homedir(), '.npm', '_npx', '361ceb562f3b3235', 'node_modules', 'playwright'),
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      return require(c);
    } catch {}
  }
  throw new Error('Playwright not found. Set PLAYWRIGHT_PATH or install playwright.');
}

async function main() {
  const html = fs.readFileSync(PLAYGROUND, 'utf8');
  const playwright = loadPlaywright();
  fs.mkdirSync(SHOTS_DIR, { recursive: true });

  const browser = await playwright.chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.setContent(html, { waitUntil: 'load' });
  await page.waitForTimeout(150);

  // 1. Viewport overflow checks
  const viewports = {};
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 760, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(120);
    viewports[`vp_${vp.width}`] = await page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
  }

  // Capture 760px Antigravity sidebar width
  await page.setViewportSize({ width: 760, height: 900 });
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(SHOTS_DIR, '05-narrow-760.png'), fullPage: false });

  // Return to desktop 1440x900
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(SHOTS_DIR, '01-studio-light.png'), fullPage: false });

  // 2. Test simulator widths & container queries
  await page.getByRole('radio', { name: '320px 右侧栏' }).click();
  await page.waitForTimeout(260);
  const sim320Width = await page.evaluate(() => document.querySelector('.studio-sim-frame')?.getBoundingClientRect().width || 0);
  await page.getByRole('radio', { name: '1080px 主面板' }).click();
  await page.waitForTimeout(260);

  // 3. Test Dialog open + Esc close
  await page.getByRole('button', { name: '确认弹窗' }).click();
  const dialogOpened = await page.evaluate(() => Boolean(document.querySelector('dialog[open]')));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);
  const dialogClosedOnEsc = await page.evaluate(() => !document.querySelector('dialog[open]'));

  // 4. Test ActionCard + Toast + Undo
  await page.getByRole('button', { name: '执行建议' }).click();
  const toastVisible = await page.evaluate(() => Boolean(document.querySelector('.dui-toast')));
  await page.locator('.dui-toast button', { hasText: '撤回' }).click();
  const toastUndone = await page.evaluate(() => !document.querySelector('.dui-toast'));

  // 5. Test Dark mode & capture screenshot
  await page.getByRole('radio', { name: '深色' }).click();
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(SHOTS_DIR, '02-studio-dark.png'), fullPage: false });

  // 6. Test Before vs After tab (still in Dark mode to prove parity!) & Light mode
  await page.getByRole('tab', { name: '创造模式 Before vs After' }).click();
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(SHOTS_DIR, '03-before-after.png'), fullPage: false });

  // 7. Test 20 Primitives tab in Paper Light mode
  await page.getByRole('radio', { name: '浅色' }).click();
  await page.getByRole('radio', { name: '宣纸皮肤' }).click();
  await page.getByRole('tab', { name: '20 原语交互画廊' }).click();
  await page.waitForTimeout(120);
  const galleryCount = await page.evaluate(() => document.querySelectorAll('.studio-gallery-grid .dui-card').length);
  await page.screenshot({ path: path.join(SHOTS_DIR, '04-primitives-gallery.png'), fullPage: false });

  // 8. Test Tokens & Contrast tab across all 4 theme x skin combinations
  await page.getByRole('tab', { name: '令牌与 WCAG 实测' }).click();
  await page.waitForTimeout(160);

  const contrastModes = [];
  for (const [themeLabel, skinLabel] of [
    ['浅色', 'DeepSeek 原生'],
    ['深色', 'DeepSeek 原生'],
    ['深色', '宣纸皮肤'],
    ['浅色', '宣纸皮肤'],
  ]) {
    await page.getByRole('radio', { name: themeLabel }).click();
    await page.getByRole('radio', { name: skinLabel }).click();
    await page.waitForTimeout(140);
    const items = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.studio-swatch')).map((s) => {
        const spans = s.querySelectorAll('span');
        return { pair: spans[0]?.textContent?.trim(), ratio: spans[1]?.textContent?.trim() };
      })
    );
    contrastModes.push({ theme: themeLabel, skin: skinLabel, items });
  }

  const allPass = contrastModes.every((m) => m.items.length === 6 && m.items.every((i) => /AA PASS/.test(i.ratio)));

  console.log(
    JSON.stringify(
      {
        ok: consoleErrors.length === 0 && pageErrors.length === 0 && allPass,
        consoleErrors,
        pageErrors,
        viewports,
        sim320Width,
        galleryCount,
        interactions: { dialogOpened, dialogClosedOnEsc, toastVisible, toastUndone },
        contrastModes,
      },
      null,
      2
    )
  );

  await browser.close();
  if (
    consoleErrors.length ||
    pageErrors.length ||
    viewports.vp_1440.overflowX > 0 ||
    viewports.vp_760.overflowX > 0 ||
    viewports.vp_390.overflowX > 0 ||
    !dialogOpened ||
    !dialogClosedOnEsc ||
    !toastVisible ||
    !toastUndone ||
    galleryCount !== 20 ||
    !allPass
  ) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
