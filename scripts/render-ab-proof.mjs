/**
 * Captures a crisp @2x side-by-side Dark Mode split-pane screenshot comparing:
 * Left: Bare Creator Mode AI slop (examples/creator-mode-ab/before-raw)
 * Right: dsh-ui source-copy compliant plugin (examples/creator-mode-ab/after-dsh-ui)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { runCheck } from '../bin/dsh-ui.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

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
  throw new Error('Playwright not found');
}

async function main() {
  const beforeCss = fs.readFileSync(path.join(ROOT, 'examples/creator-mode-ab/before-raw/styles.css'), 'utf8');
  const afterCss = fs.readFileSync(path.join(ROOT, 'examples/creator-mode-ab/after-dsh-ui/styles.css'), 'utf8');
  const rawCheck = runCheck(path.join(ROOT, 'examples/creator-mode-ab/before-raw'));
  const afterCheck = runCheck(path.join(ROOT, 'examples/creator-mode-ab/after-dsh-ui'));

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
@supports (corner-shape: superellipse(1.5)) {
  *, *::before, *::after { corner-shape: superellipse(1.5); }
}
body[data-ds-dark-theme] {
  --dsw-alias-bg-base: #151517;
  --dsw-alias-card-fill: #212123;
  --dsw-alias-bg-module-platform: #2c2c2e;
  --dsw-alias-button-elevated-fill: #2c2c2e;
  --dsw-alias-button-primary-fill: #f9fafb;
  --dsw-alias-label-primary: #f9fafb;
  --dsw-alias-label-secondary: #b8bfc9;
  --dsw-alias-label-tertiary: #9ca3af;
  --dsw-alias-label-primary-inverted: #0f1115;
  --dsw-alias-border-l1: rgba(255,255,255,0.08);
  --dsw-alias-border-l2: rgba(255,255,255,0.12);
  --dsw-alias-state-success-primary: #4ed17e;
  --dsw-alias-state-warn-secondary: #f7ad31;
}
body {
  margin: 0;
  padding: 24px;
  background: #0d0e11;
  color: #f9fafb;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif;
}
.ab-wrap {
  max-width: 1180px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}
.ab-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ab-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  padding: 0 2px;
}
.ab-bar-bad { color: #f87171; }
.ab-bar-good { color: #4ed17e; }
.ab-slot {
  width: 100%;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,0.14);
  overflow: hidden;
  background: #151517;
}
${beforeCss}
${afterCss}
</style>
</head>
<body data-ds-dark-theme>
  <div class="ab-wrap">
    <div class="ab-col">
      <div class="ab-bar">
        <span>Before：无约束创造模式（破暗黑 + 装饰废话 + 超椭圆圆角变形）</span>
        <span class="ab-bar-bad">dsh-ui check: ${rawCheck.totalFindings} hits</span>
      </div>
      <div class="ab-slot">
        <div class="raw-root">
          <div class="raw-eyebrow">WORKSPACE INSPECTOR · LIVE TELEMETRY</div>
          <h2 style="margin:4px 0;font-size:16px;color:#0f172a">工作区规则与快照检查器</h2>
          <div class="raw-badge-row">
            <span class="raw-badge">AI-NATIVE</span>
            <span class="raw-badge">ZERO-FRICTION</span>
            <span class="raw-badge">REAL-TIME</span>
          </div>
          <div class="raw-card">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="color:#0f172a;font-size:14px">校验条目（默认浅色写死 + 窗口 @media）</strong>
              <span style="font-size:12px;color:#334155"><span class="raw-dot"></span> LIVE</span>
            </div>
            <div class="raw-btn-wall">
              <button type="button" class="raw-btn">全部</button>
              <button type="button" class="raw-btn">运行中</button>
              <button type="button" class="raw-btn">待确认</button>
              <button type="button" class="raw-btn">异常</button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="ab-col">
      <div class="ab-bar">
        <span>After：接入 QUICK-UI.md + dsh-ui（宿主深色 + 分屏容器 + round）</span>
        <span class="ab-bar-good">dsh-ui check: ${afterCheck.totalFindings} hits</span>
      </div>
      <div class="ab-slot">
        <div class="rsc-root">
          <div class="rsc-head">
            <h2 class="rsc-title">工作区规则与快照检查器</h2>
            <button type="button" class="rsc-btn rsc-btn--base">立即巡检</button>
          </div>
          <div class="rsc-seg" role="radiogroup" aria-label="筛选状态">
            <button type="button" role="radio" class="rsc-seg-item" aria-checked="true">全部</button>
            <button type="button" role="radio" class="rsc-seg-item" aria-checked="false">运行中</button>
            <button type="button" role="radio" class="rsc-seg-item" aria-checked="false">待确认</button>
            <button type="button" role="radio" class="rsc-seg-item" aria-checked="false">异常</button>
          </div>
          <div class="rsc-list">
            <div class="rsc-row">
              <span class="rsc-status"><span class="rsc-dot"></span><span>已完成</span></span>
              <span style="flex:1;font-size:13.5px">核对工作区 rules 契约</span>
              <span class="rsc-meta">38 ms</span>
            </div>
            <div class="rsc-row">
              <span class="rsc-status"><span class="rsc-dot rsc-dot--wait"></span><span>待确认</span></span>
              <span style="flex:1;font-size:13.5px">更新本地规则快照</span>
              <span class="rsc-meta">1 项待确认</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const playwright = loadPlaywright();
  const browser = await playwright.chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const context = await browser.newContext({ viewport: { width: 1200, height: 340 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.waitForTimeout(100);
  const out = path.join(ROOT, 'docs/screenshots/06-creator-mode-ab-proof.png');
  await page.screenshot({ path: out, fullPage: true });
  await browser.close();
  console.log(JSON.stringify({ ok: true, out, rawHits: rawCheck.totalFindings, afterHits: afterCheck.totalFindings }));
}

main().catch((err) => { console.error(err); process.exit(1); });
