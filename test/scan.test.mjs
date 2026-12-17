import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { scan, scanHtml } from '../bin/audit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('dsh-ui scan refuses to execute without --trust', async () => {
  await assert.rejects(() => scan(path.join(ROOT, 'docs/playground.html'), {}), /--trust/);
});

test('dsh-ui scanHtml passes clean fixture and catches overflow, unlabeled control, contrast, and ellipsis review', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-scan-'));
  const browser = await chromium.launch();
  try {
    const cleanReport = await scanHtml(browser, path.join(ROOT, 'docs/playground.html'), {
      widths: [320, 760],
      themes: ['light', 'dark'],
    });
    assert.equal(cleanReport.schema, 'dsh-ui/scan/1');
    assert.equal(cleanReport.ok, true, JSON.stringify(cleanReport.rows, null, 2));
    assert.equal(cleanReport.summary.checks, 4);
    assert.equal(cleanReport.summary.failed, 0);

    const transitionHtml = path.join(tmp, 'transition-dark.html');
    fs.writeFileSync(
      transitionHtml,
      `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; background: #ffffff; color: #111827; font: 14px/1.5 sans-serif; }
  body[data-ds-dark-theme="true"] { background: #121417; color: #f3f4f6; }
  button {
    background-color: #ffffff;
    color: #111827;
    transition: background-color 0.25s ease;
  }
  body[data-ds-dark-theme="true"] button {
    background-color: #21262d;
    color: #f0f6fc;
  }
</style>
</head>
<body>
  <button type="button">Cancel</button>
</body>
</html>`,
      'utf8',
    );
    const transitionReport = await scanHtml(browser, transitionHtml, {
      widths: [320],
      themes: ['light', 'dark'],
    });
    assert.equal(transitionReport.ok, true, JSON.stringify(transitionReport.rows, null, 2));

    const brokenHtml = path.join(tmp, 'broken.html');
    fs.writeFileSync(
      brokenHtml,
      `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; background: #ffffff; color: #111827; font: 14px/1.5 sans-serif; }
  .wide { width: 600px; height: 24px; }
  .muted { color: #cccccc; background: #ffffff; }
  .path {
    width: 140px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
</head>
<body>
  <div class="wide">Wide fixed box</div>
  <button id="icon-only" type="button"><svg width="16" height="16"></svg></button>
  <p class="muted">Low contrast text</p>
  <div class="path" data-test="path">/Users/example/workspaces/contracts/2026-final-contract.pdf</div>
</body>
</html>`,
      'utf8',
    );

    const brokenReport = await scanHtml(browser, brokenHtml, {
      widths: [320],
      themes: ['light'],
    });
    assert.equal(brokenReport.ok, false);
    assert.deepEqual(brokenReport.firstFailure, { theme: 'light', width: 320 });

    const row = brokenReport.rows[0];
    const kinds = new Set(row.issues.map((i) => i.kind));
    assert.ok(kinds.has('page-overflow'), `Expected page-overflow, got: ${[...kinds].join(', ')}`);
    assert.ok(
      kinds.has('missing-accessible-name'),
      `Expected missing-accessible-name, got: ${[...kinds].join(', ')}`,
    );
    assert.ok(kinds.has('low-contrast'), `Expected low-contrast, got: ${[...kinds].join(', ')}`);
    assert.ok(
      row.review.some((r) => r.kind === 'ellipsis-truncation'),
      `Expected ellipsis-truncation in review, got: ${JSON.stringify(row.review)}`,
    );
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
