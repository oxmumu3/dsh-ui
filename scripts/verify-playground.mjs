import { chromium } from 'playwright';
import { build as esbuild } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { replay } from '../bin/audit.mjs';

const read = (name) => fs.readFileSync(name, 'utf8');
const spec = JSON.parse(read('docs/inspector.case.json'));
const registry = JSON.parse(read('registry.json'));
const tokens = JSON.parse(read(registry.tokensFile.replace('dsh-tokens.css', 'tokens.json')));
const browser = await chromium.launch();
const results = { browser: browser.version(), sdk: registry.hostContractVersion };
const screenshots = process.env.DUI_SHOTS;
if (screenshots) fs.mkdirSync(screenshots, { recursive: true });
async function capture(page, name) {
  if (screenshots) await page.screenshot({ path: path.join(screenshots, name + '.png'), fullPage: true });
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(6000);
  await page.goto(pathToFileURL(path.resolve('docs/playground.html')).href);

  // 1. Default landing view MUST be Component Library (#gallery) with all 25 interactive cards visible
  assert.equal(await page.locator('#gallery').isVisible(), true);
  assert.equal(await page.locator('[data-primitive-card]').count(), registry.primitives.length);
  await capture(page, '01-gallery-light');

  // Layer filter + narrow 320px toggle
  await page.locator('[data-layer-filter="journey"]').click();
  assert.equal(await page.locator('[data-primitive-card]:visible').count(), 5);
  await page.locator('[data-layer-filter="all"]').click();
  assert.equal(await page.locator('[data-primitive-card]:visible').count(), 25);

  await page.locator('#gallery-width').getByRole('radio', { name: '320px 右栏窄屏', exact: true }).click();
  assert.equal(await page.locator('#gallery-grid').evaluate((el) => el.classList.contains('is-narrow')), true);
  await page.locator('#gallery-width').getByRole('radio', { name: '自适应', exact: true }).click();

  // Exercise core visual primitive interactions directly in #gallery
  const actionCard = page.locator('[data-primitive-card="action-card"]');
  await actionCard.getByRole('button', { name: '开始', exact: true }).click();
  assert.equal(await actionCard.getByRole('button', { name: '开始', exact: true }).count(), 0);
  assert.match(await actionCard.innerText(), /示例检查完成/);

  const approvalCard = page.locator('[data-primitive-card="approval-banner"]');
  await approvalCard.getByRole('button').first().click();
  assert.match(await approvalCard.innerText(), /重置示例/);

  const dialogCard = page.locator('[data-primitive-card="dialog"]');
  const dialogBtn = dialogCard.getByRole('button', { name: '查看详情', exact: true });
  await dialogBtn.click();
  assert(await page.locator('dialog:modal').count());
  await page.keyboard.press('Escape');
  assert(await dialogBtn.evaluate((el) => document.activeElement === el));

  const snippetCard = page.locator('[data-primitive-card="code-snippet"]');
  await snippetCard.locator('details summary').click();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw Error('denied');
        },
      },
      configurable: true,
    }),
  );
  await snippetCard.locator('.comp-stage button').click();
  await snippetCard.getByText('请手动复制').waitFor();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (v) => (window.clip = v) },
      configurable: true,
    }),
  );
  await snippetCard.locator('.comp-stage button').click();
  assert.equal(await page.evaluate(() => window.clip), 'npx --no-install dsh-ui list');

  // Exercise all 5 REAL 2.7 headless journey primitives inside #gallery
  // (a) revision-controller: amend to v2 fences delayed v1 receipt
  const revCard = page.locator('[data-primitive-card="revision-controller"]');
  await revCard.getByRole('button', { name: '发出 v1 请求', exact: true }).click();
  await revCard.getByRole('button', { name: '原地改到 v2', exact: true }).click();
  await revCard.getByRole('button', { name: '放行迟到回执', exact: true }).click();
  assert.match(await revCard.innerText(), /stale: true/);
  assert.match(await revCard.innerText(), /JSON/);

  // (b) transaction-gate: lost-receipt locks writes === 1 and reconciles read-only
  const txCard = page.locator('[data-primitive-card="transaction-gate"]');
  await txCard.getByRole('button', { name: '提交（模拟丢回执）', exact: true }).click();
  assert.match(await txCard.innerText(), /unknown/);
  await txCard.getByRole('button', { name: '尝试重复提交（已锁）', exact: true }).click();
  assert.match(await txCard.innerText(), /skipped: true/);
  assert.match(await txCard.innerText(), /写入 1 次/);
  await txCard.getByRole('button', { name: '只读核对结果', exact: true }).click();
  assert.match(await txCard.innerText(), /已核对生效/);
  assert.match(await txCard.innerText(), /写入 1 次/);

  // (c) collection-focus: removing row moves real DOM focus to next row, never body
  const colCard = page.locator('[data-primitive-card="collection-focus"]');
  const firstReadBtn = colCard.locator('[data-demo-read="c1"]');
  await firstReadBtn.focus();
  await page.keyboard.press('Enter');
  assert.equal(await colCard.evaluate(() => document.activeElement?.getAttribute('data-demo-read')), 'c2');

  // (d) draft-store: discardDraft preserves committed rev; rollback clears approval
  const draftCard = page.locator('[data-primitive-card="draft-store"]');
  await draftCard.locator('#gallery-draft-input').fill('v2 · 导出 JSON');
  await draftCard.getByRole('button', { name: '清空草稿', exact: true }).click();
  assert.equal(await draftCard.locator('#gallery-draft-input').inputValue(), '默认方案（v1）');
  await draftCard.locator('#gallery-draft-input').fill('v2 · 导出 JSON');
  await draftCard.getByRole('button', { name: '提交草稿', exact: true }).click();
  await draftCard.getByRole('button', { name: '批准当前版', exact: true }).click();
  assert.match(await draftCard.innerText(), /授权版：v2/);
  await draftCard.getByRole('button', { name: '回退已提交版', exact: true }).click();
  assert.match(await draftCard.innerText(), /授权版：未授权/);

  // (e) session-handoff: protects existing draft & isolates poll from mutation error
  const handoffCard = page.locator('[data-primitive-card="session-handoff"]');
  await handoffCard.getByRole('button', { name: '预填草稿（保护已有输入）', exact: true }).click();
  assert.match(await handoffCard.innerText(), /blocked-existing-draft/);
  await handoffCard.getByRole('button', { name: '模拟写失败', exact: true }).click();
  await handoffCard.getByRole('button', { name: '触发后台轮询', exact: true }).click();
  assert.match(await handoffCard.innerText(), /上次发送失败：通道暂不可达/);

  await page.selectOption('#theme', 'dark');
  await capture(page, '02-gallery-dark');

  // 2. Slot Reference Lab (#lab) — all 4 inspector slots + reading-triage
  const radio = (root, name) => page.locator(root).getByRole('radio', { name, exact: true });
  await page.getByRole('button', { name: '槽位示例', exact: true }).click();
  assert.equal(await page.inputValue('#fault'), 'lost');
  await page.selectOption('#lab-font', '20');
  await radio('#slots', '右侧栏').click();
  await radio('#sample', '异常').click();
  assert.equal(await page.locator('#sample').evaluate((e) => e.clientWidth), 320);
  assert.equal(await page.locator('[data-item]').count(), 1);
  await page.getByRole('button', { name: '应用 1 项变更', exact: true }).click();
  await page.getByText('核对结果', { exact: true }).waitFor();
  assert.match(await page.innerText('#hint'), /核对结果/);
  await radio('#slots', '行动卡').click();
  await page.getByText('核对结果', { exact: true }).click();
  await page.getByText('变更已生效', { exact: true }).waitFor();
  await radio('#slots', '主面板').click();
  assert.equal(await page.getByText('应用 1 项变更', { exact: true }).count(), 0);
  assert.match(await page.innerText('#hint'), /已生效/);
  await radio('#slots', '设置').click();
  await page.selectOption('#fault', 'offline');
  await page.getByRole('switch').click();
  assert.match(await page.locator('#sample').innerText(), /保存失败/);
  await page.selectOption('#fault', 'none');
  await page.getByRole('switch').click();
  assert.match(await page.locator('#sample').innerText(), /偏好已保存/);

  // Switch to 2.7 reading-triage inside #lab
  await radio('#task-switch', '右栏阅读快筛（2.7 零弹窗）').click();
  const triageBtn = page.locator('#triage-stage [data-mark-read="item-1"]');
  await triageBtn.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#triage-stage').evaluate(() => document.activeElement?.getAttribute('data-mark-read')), 'item-2');
  await capture(page, '03-lab-triage-dark');

  // 3. Real Data & Guide Tab (#guide)
  await page.getByRole('button', { name: '实测与接入', exact: true }).click();
  const guideText = await page.locator('#guide').innerText();
  assert.match(guideText, /@oxmumu3\/dsh-ui@latest/);
  assert.match(guideText, /npx --no-install dsh-ui template settings-section/);
  assert.match(guideText, /node \.\/example\/prepare\.mjs/);
  assert.match(guideText, /dsh-ui audit \.\/example\/case\.json --trust/);
  assert.match(guideText, /61,812/);
  assert.match(guideText, /32,517/);
  assert.doesNotMatch(guideText, /audit docs\/inspector/);
  await capture(page, '04-guide-dark');

  assert.deepEqual(errors, []);
  results.gallery = registry.primitives.length;

  // 4. Token contrast verification across 4 themes (36 checks)
  await page.goto(pathToFileURL(path.resolve('docs/playground.html')).href);
  await page.addStyleTag({
    content: read('node_modules/@deepseek-ai/dsh-client-ui-theme/src/styles/design-platform.css'),
  });
  results.contrast = {};
  for (const theme of ['light', 'dark', 'paper', 'paperDark']) {
    await page.selectOption('#theme', theme);
    const pairs = await page.evaluate(({ tokens, contrastPairs }) => {
      const chip = document.createElement('span');
      document.body.append(chip);
      function lum(rgb) {
        const c = rgb.match(/\d+(\.\d+)?/g).map(Number);
        if (c.length !== 3) throw Error('Expected opaque color: ' + rgb);
        const [r, g, b] = c
          .map((n) => n / 255)
          .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      const out = contrastPairs.map(({ fg, bg, minRatio }) => {
        chip.style.color = 'var(' + tokens[fg].cssVar + ')';
        chip.style.backgroundColor = 'var(' + tokens[bg].cssVar + ')';
        const css = getComputedStyle(chip);
        const a = lum(css.color);
        const b = lum(css.backgroundColor);
        return { fg, bg, minRatio, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
      });
      chip.remove();
      return out;
    }, tokens);
    results.contrast[theme] = pairs;
    for (const item of pairs) assert(item.ratio >= item.minRatio, theme + ' ' + JSON.stringify(item));
  }

  // 5. Multi-width zero-overflow check on BOTH #gallery and #lab
  results.widths = [];
  for (const width of [...spec.widths, 390, 680, 760, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    await page.selectOption('#font', '20');
    for (const theme of ['light', 'dark']) {
      await page.selectOption('#theme', theme);
      const galOverflow = await page.evaluate(() =>
        document.documentElement.scrollWidth > window.innerWidth + 1 ? ['document-gallery'] : [],
      );
      assert.deepEqual(galOverflow, [], 'gallery ' + theme + ' viewport ' + width);
    }
    results.widths.push(width);
  }
  await page.getByRole('button', { name: '槽位示例', exact: true }).click();
  for (const width of [...spec.widths, 390, 680, 760, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    await page.selectOption('#lab-font', '20');
    for (const theme of ['light', 'dark']) {
      await page.selectOption('#theme', theme);
      if (width === 760 && theme === 'light') await capture(page, '05-narrow-760');
      await page.evaluate(
        () =>
          (document.querySelector('.dui-compare-line:last-child code').textContent =
            '研发文档/部署草案/' + 'veryLongPath_2026_'.repeat(9) + '文件.json'),
      );
      const overflow = await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll(
            '#sample, #sample .dui-inspect-body, #sample .dui-compare-line code, #sample button',
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.className || e.tagName),
      );
      assert.deepEqual(overflow, [], 'lab ' + theme + ' viewport ' + width + ': ' + overflow);
    }
  }

  // 6. A/B regression check (real React in test process only)
  const reactIife = (
    await esbuild({
      stdin: {
        contents:
          "import React from 'react'; import * as ReactDOM from 'react-dom/client'; window.React = React; window.ReactDOM = ReactDOM;",
        resolveDir: process.cwd(),
        loader: 'js',
      },
      bundle: true,
      write: false,
      format: 'iife',
      define: { 'process.env.NODE_ENV': '"production"' },
    })
  ).outputFiles[0].text;
  results.ab = [];
  for (const [dir, selector] of [
    ['examples/regressions/selection-only', '.rsc-row'],
    ['examples/creator-mode-ab/after-dsh-ui', '[data-item]'],
  ]) {
    const ab = await browser.newPage({ viewport: { width: 760, height: 820 } });
    await ab.goto(pathToFileURL(path.resolve('docs/playground.html')).href);
    await ab.evaluate(
      () => (document.documentElement.innerHTML = '<head></head><body><div id="mount"></div></body>'),
    );
    await ab.addScriptTag({ content: reactIife });
    await ab.addStyleTag({ content: read(dir + '/styles.css') });
    await ab.evaluate(() => {
      window.__ModuleLoader__ = {
        load: ({ factory }) =>
          factory(() => React).apply({
            effect: (f) => f(),
            slots: {
              inject: (key, f) => f(),
              register: ({ name }, View) => {
                if (name === 'main')
                  ReactDOM.createRoot(document.querySelector('#mount')).render(React.createElement(View));
              },
            },
          }),
      };
    });
    await ab.addScriptTag({ path: dir + '/client.js' });
    if (selector === '[data-item]') await ab.getByText('检查规则', { exact: true }).click();
    await ab.getByRole('radio', { name: '异常' }).click();
    const rows = await ab.locator(selector).allInnerTexts();
    const ok = rows.length === 1 && rows[0].includes('冲突');
    results.ab.push({ dir, rows, ok });
    await capture(ab, ok ? 'after' : 'before');
    await ab.close();
  }
  assert.deepEqual(
    results.ab.map((x) => x.ok),
    [false, true],
  );

  // 7. Automated replay of docs/inspector.case.json (?fixture mode)
  results.audit = await replay(browser, 'docs/inspector.case.json', spec);
  assert(results.audit.ok, JSON.stringify(results.audit.rows.find((r) => !r.ok)));

  if (process.env.DUI_REPORT)
    fs.writeFileSync(process.env.DUI_REPORT, JSON.stringify(results, null, 2) + '\n');
  console.log(
    JSON.stringify({
      widths: results.widths,
      contrastChecks: Object.values(results.contrast).flat().length,
      ab: results.ab,
      components: results.gallery,
    }),
  );
} finally {
  await browser.close();
}
