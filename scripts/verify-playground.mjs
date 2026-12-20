import { chromium } from 'playwright';
import { build as esbuild } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { replay } from '../bin/audit.mjs';
const read = (name) => fs.readFileSync(name, 'utf8');
const spec = JSON.parse(read('docs/inspector.case.json')),
  registry = JSON.parse(read('registry.json'));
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
  assert.equal(await page.inputValue('#fault'), 'lost');
  assert((await page.locator('#fault').boundingBox()).y < 440);
  assert.match(await page.innerText('#hint'), /应用/);
  await capture(page, '01-studio-light');
  const radio = (root, name) => page.locator(root).getByRole('radio', { name, exact: true });
  await page.selectOption('#theme', 'dark');
  await page.selectOption('#font', '20');
  await radio('#slots', '右侧栏').click();
  await radio('#sample', '异常').click();
  assert.equal(await page.locator('#sample').evaluate((e) => e.clientWidth), 320);
  assert.equal(await page.locator('[data-item]').count(), 1);
  await page.locator('summary').first().click();
  await page.locator('#take').click();
  const handoff = await page.innerText('#handoff');
  assert.match(handoff, /npx --no-install dsh-ui template rightbar-inspector/);
  assert.match(handoff, /node .\/example\/prepare.mjs/);
  assert.match(handoff, /dsh-ui audit .\/example\/case.json --trust/);
  assert.doesNotMatch(handoff, /audit docs\/inspector/);
  await page.getByRole('button', { name: '任务演示' }).click();
  await page.selectOption('#fault', 'lost');
  await page.getByRole('button', {name:'应用 1 项变更',exact:true}).click();
  await page.getByText('核对结果', { exact: true }).waitFor();
  assert.match(await page.innerText('#hint'), /核对结果/);
  await capture(page, '02-studio-dark');
  await radio('#slots', '行动卡').click();
  await page.getByText('核对结果', { exact: true }).click();
  await page.getByText('变更已生效', { exact: true }).waitFor();
  await radio('#slots', '主面板').click();
  assert.equal(await page.getByText('应用 1 项变更', { exact: true }).count(), 0);
  assert.match(await page.innerText('#hint'), /已生效/);
  await capture(page, '06-result');
  await radio('#slots', '设置').click();
  await page.selectOption('#fault', 'offline');
  await page.getByRole('switch').click();
  assert.match(await page.locator('#sample').innerText(), /保存失败/);
  await page.selectOption('#fault', 'none');
  await page.getByRole('switch').click();
  assert.match(await page.locator('#sample').innerText(), /偏好已保存/);
  await page.getByRole('button', { name: '组件库', exact: true }).click();
  for (const spec of registry.primitives) {
    await page.selectOption('#primitive', spec.id);
    assert(await page.locator('#live > :first-child').isVisible(), spec.id);
    if (spec.id === 'action-card') {
      await page.locator('#live').getByText('开始', {exact:true}).click();
      assert.equal(await page.locator('#live').getByText('开始', {exact:true}).count(), 0);
      assert.match(await page.innerText('#live'), /示例检查完成/);
    }
    if (spec.id === 'dialog') {
      const btn = page.getByText('查看详情', { exact: true });
      await btn.click();
      assert(await page.locator('dialog:modal').count());
      await page.keyboard.press('Escape');
      assert(await btn.evaluate((el) => document.activeElement === el));
    }
    if (spec.id === 'code-snippet') {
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
      await page.locator('#live button').click();
      await page.getByText('请手动复制').waitFor();
      await page.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: async (v) => (window.clip = v) },
        }),
      );
      await page.locator('#live button').click();
      assert.equal(await page.evaluate(() => window.clip), 'npx --no-install dsh-ui list');
    }
  }
  await page.selectOption('#primitive', 'execution-trace');
  await capture(page, '04-primitives-gallery');
  await page.getByText('接入指南', { exact: true }).click();
  assert.match(await page.locator('#handoff').innerText(), /settings-section/);
  assert.deepEqual(errors, []);
  results.gallery = registry.primitives.length;
  await page.goto(pathToFileURL(path.resolve('docs/playground.html')).href);
  await page.addStyleTag({
    content: read('node_modules/@deepseek-ai/dsh-client-ui-theme/src/styles/design-platform.css'),
  });
  results.contrast = {};
  for (const theme of ['light', 'dark', 'paper', 'paperDark']) {
    await page.selectOption('#theme', theme);
    const pairs = await page.evaluate(({ tokens, contrastPairs }) => {
      const chip = document.createElement('span');
      document.querySelector('#sample').append(chip);
      function lum(rgb) {
        const c = rgb.match(/\d+(\.\d+)?/g).map(Number);
        if (c.length !== 3) throw Error('Expected opaque color: ' + rgb);
        const [r, g, b] = c
          .map((n) => n / 255)
          .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      const pairs = contrastPairs.map(({ fg, bg, minRatio }) => {
        chip.style.color = 'var(' + tokens[fg].cssVar + ')';
        chip.style.backgroundColor = 'var(' + tokens[bg].cssVar + ')';
        const css = getComputedStyle(chip);
        const a = lum(css.color),
          b = lum(css.backgroundColor);
        return { fg, bg, minRatio, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
      });
      chip.remove();
      return pairs;
    }, tokens);
    results.contrast[theme] = pairs;
    for (const item of pairs) assert(item.ratio >= item.minRatio, theme + ' ' + JSON.stringify(item));
  }
  results.widths = [];
  for (const width of [...spec.widths, 390, 680, 760, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    await page.selectOption('#font', '20');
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
            '#sample, #sample .dui-inspect-body, #sample .dui-compare-line code,#sample button',
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.className || e.tagName),
      );
      assert.deepEqual(overflow, [], theme + ' viewport ' + width + ': ' + overflow);
    }
    results.widths.push(width);
  }
  // Both samples run with real React in the test process only.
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
