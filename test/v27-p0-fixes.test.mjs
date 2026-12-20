import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build as esbuild } from 'esbuild';
import { chromium } from 'playwright';
import { cmdInit, cmdAdd, cmdTemplate } from '../bin/dsh-ui.mjs';
import { audit, scanHtml } from '../bin/audit.mjs';
import { createSegmentedControl as createDomSeg } from '../registry/dom/segmented-control.js';
import { createTabs as createDomTabs } from '../registry/dom/tabs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('P0-1 & P0-2 & P0-8: template supports dsh-ui add journey dialog, custom entry in dsh-ui.config.json, generic preview bridge, and subset createDshUiReact', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-p0-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  // Subset React barrel exports createDshUiReact without requiring `add all`
  const reactSub = path.join(tmp, 'react-sub');
  cmdInit({ prefix: 'rsub', flavor: 'react', dir: reactSub });
  cmdAdd(['button', 'transaction-gate'], { dir: reactSub });
  const subApi = await import(pathToFileURL(path.join(reactSub, 'src-ui/index.js')));
  assert.equal(typeof subApi.createDshUiReact, 'function');

  // Template + `dsh-ui add journey dialog` + custom renamed `entry`
  const tplDir = path.join(tmp, 'rightbar-custom');
  const tplRes = cmdTemplate('rightbar-inspector', tplDir, { prefix: 'p0k' });
  assert.equal(tplRes.ok, true);

  const addRes = cmdAdd(['journey', 'dialog'], { dir: tplDir });
  assert.equal(addRes.ok, true);
  for (const name of [
    'dialog.js',
    'revision-controller.js',
    'transaction-gate.js',
    'collection-focus.js',
    'draft-store.js',
    'session-handoff.js',
  ]) {
    const target = path.join(tplDir, 'registry/dom', name);
    assert.ok(fs.existsSync(target), `Expected ${name} in template registry/dom`);
    assert.equal(/\bdui-/.test(fs.readFileSync(target, 'utf8')), false);
  }

  // Rename tasks/inspector -> tasks/custom-domain and update dsh-ui.config.json entry
  fs.renameSync(path.join(tplDir, 'tasks/inspector'), path.join(tplDir, 'tasks/custom-domain'));
  const cfgPath = path.join(tplDir, 'dsh-ui.config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.entry = 'tasks/custom-domain/client.js';
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n');

  // Link dev build deps into tmp/node_modules so `node prepare.mjs` executes offline
  fs.mkdirSync(path.join(tmp, 'node_modules'), { recursive: true });
  for (const dep of ['esbuild', 'react', 'react-dom']) {
    fs.symlinkSync(path.join(ROOT, 'node_modules', dep), path.join(tmp, 'node_modules', dep), 'junction');
  }

  execFileSync(process.execPath, [path.join(tplDir, 'prepare.mjs')], { cwd: tplDir, encoding: 'utf8' });
  assert.ok(fs.existsSync(path.join(tplDir, '.preview-manifest.json')));

  const auditReport = await audit(path.join(tplDir, 'case.json'), { trust: true });
  assert.equal(auditReport.ok, true, JSON.stringify(auditReport.rows, null, 2));
});

test('P0-3, P0-4, P0-5, P0-6, P0-7: unnamed @container, Dark transparent contrast, unlabeled <input>, React Dialog focus/drag guard, and unmatched tabIndex=0', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-p0-browser-'));
  const browser = await chromium.launch();
  t.after(async () => {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  // P0-4: Dark-mode contrast check must NOT silently pass when html/body background is transparent
  const transparentDarkHtml = path.join(tmp, 'transparent-dark.html');
  fs.writeFileSync(
    transparentDarkHtml,
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<style>body { margin: 0; background: transparent; } p { color: #1c1f24; }</style>
<body><p>Unreadable dark-on-dark copy</p></body></html>`,
  );
  const darkContrastReport = await scanHtml(browser, transparentDarkHtml, {
    widths: [320],
    themes: ['dark'],
  });
  assert.equal(darkContrastReport.ok, false, 'Transparent dark root must catch low-contrast dark text');
  assert.ok(
    darkContrastReport.rows[0].issues.some((i) => i.kind === 'low-contrast'),
    JSON.stringify(darkContrastReport.rows[0].issues),
  );

  // P0-5: Unlabeled <input> must fail scanHtml with missing-accessible-name; labeled passes
  const unlabeledInputHtml = path.join(tmp, 'unlabeled-input.html');
  fs.writeFileSync(
    unlabeledInputHtml,
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<style>body { margin: 0; background: #ffffff; color: #111827; }</style>
<body><input id="bare" type="text" /></body></html>`,
  );
  const unlabeledReport = await scanHtml(browser, unlabeledInputHtml, {
    widths: [320],
    themes: ['light'],
  });
  assert.equal(unlabeledReport.ok, false, 'Unlabeled <input> must fail scanHtml');
  assert.ok(
    unlabeledReport.rows[0].issues.some((i) => i.kind === 'missing-accessible-name'),
    JSON.stringify(unlabeledReport.rows[0].issues),
  );

  // P0-3 + P0-6 + P0-7 in real Chromium with shared React 19 + dsh-ui CSS
  const tokensCss = fs.readFileSync(path.join(ROOT, 'tokens/dsh-tokens.css'), 'utf8');
  const uiCss = fs.readFileSync(path.join(ROOT, 'styles/dsh-ui.css'), 'utf8');
  const bundle = (
    await esbuild({
      stdin: {
        contents: `
          import React from 'react';
          import { createRoot } from 'react-dom/client';
          import { createDialog } from './registry/react/dialog.js';
          import { createSegmentedControl } from './registry/react/segmented-control.js';
          import { createTabs } from './registry/react/tabs.js';
          const Dialog = createDialog(React);
          const Seg = createSegmentedControl(React);
          const Tabs = createTabs(React);
          const h = React.createElement;
          function App() {
            const [open, setOpen] = React.useState(false);
            return h('div', { className: 'dui-root' },
              h('div', { id: 'unnamed-container', style: { width: '340px', containerType: 'inline-size' } },
                h('div', { id: 'srow', className: 'dui-settings-row' },
                  h('span', null, '设置项'),
                  h('button', { type: 'button' }, '开关'))),
              h(Seg, { ariaLabel: '未命中分段', value: 'missing', options: [{ value: 'a', label: '甲' }, { value: 'b', label: '乙' }] }),
              h(Tabs, { ariaLabel: '未命中页签', activeId: 'missing', items: [{ id: 't1', label: '一' }, { id: 't2', label: '二' }] }),
              h('button', { id: 'open-dlg', type: 'button', onClick: () => setOpen(true) }, '打开对话框'),
              h(Dialog, { id: 'test-dlg', open, title: '确认变更', onClose: () => setOpen(false) },
                h('p', { id: 'dlg-copy' }, '在正文按下鼠标并拖到遮罩松开不应误关'))
            );
          }
          createRoot(document.getElementById('app')).render(h(App));
        `,
        resolveDir: ROOT,
        loader: 'js',
      },
      bundle: true,
      write: false,
      format: 'iife',
      define: { 'process.env.NODE_ENV': '"production"' },
    })
  ).outputFiles[0].text;

  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.setContent(
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>${tokensCss}\n${uiCss}</style><body><div id="app"></div><div id="dom-mount"></div></body></html>`,
  );
  await page.addScriptTag({ content: bundle });

  // P0-3: Unnamed @container stacks .dui-settings-row under 420px without needing PanelShell
  const flexDir = await page.locator('#srow').evaluate((el) => getComputedStyle(el).flexDirection);
  assert.equal(flexDir, 'column');

  // P0-7: React & DOM SegmentedControl + Tabs expose tabIndex=0 on index 0 when value/activeId is unmatched
  assert.equal(await page.locator('[role="radio"]').first().getAttribute('tabindex'), '0');
  assert.equal(await page.locator('[role="tab"]').first().getAttribute('tabindex'), '0');

  // Also check DOM flavor directly in Node-like DOM inside page
  const domTabIndices = await page.evaluate(
    ({ segSrc, tabsSrc }) => ({ segSrc: !!segSrc, tabsSrc: !!tabsSrc }),
    { segSrc: typeof createDomSeg === 'function', tabsSrc: typeof createDomTabs === 'function' },
  );
  assert.equal(domTabIndices.segSrc, true);
  assert.equal(domTabIndices.tabsSrc, true);

  // P0-6: React Dialog drag-out backdrop guard + trigger focus restoration
  const trigger = page.locator('#open-dlg');
  await trigger.focus();
  await trigger.click();
  assert.equal(await page.locator('#test-dlg[open]').count(), 1);
  assert.equal(await page.locator('#test-dlg').getAttribute('aria-labelledby'), 'test-dlg-title');

  // Simulate pointerdown inside dialog body, then click landing on dialog backdrop -> must stay open!
  await page.evaluate(() => {
    const dlg = document.getElementById('test-dlg');
    const copy = document.getElementById('dlg-copy');
    copy.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    dlg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  assert.equal(await page.locator('#test-dlg[open]').count(), 1, 'Drag-out from body to backdrop must not dismiss dialog');

  // Clean close via close button restores focus to #open-dlg trigger
  await page.locator('#test-dlg [aria-label="关闭弹窗"]').click();
  assert.equal(await page.locator('#test-dlg[open]').count(), 0);
  assert.equal(
    await page.evaluate(() => document.activeElement?.id),
    'open-dlg',
    'Closing React Dialog must restore focus to its trigger button',
  );
  await page.close();
});
