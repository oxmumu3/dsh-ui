import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

const read = (file) => fs.readFileSync(file, 'utf8');
const digest = (body) => createHash('sha256').update(body).digest('hex');
const example = 'https://fixture.invalid/';
const assertions = ['text', 'value', 'absent', 'count', 'focus', 'visible', 'attr'];
const actions = ['click', 'press', 'select', 'fill', ...assertions];
export function validate(spec) {
  if (
    !spec ||
    typeof spec.html !== 'string' ||
    !Array.isArray(spec.steps) ||
    !spec.steps.length ||
    !spec.steps.some((s) => assertions.includes(s?.action))
  )
    throw Error('Supply html and steps with at least one assertion');
  for (const step of spec.steps) {
    if (!actions.includes(step?.action) || typeof step.selector !== 'string' || !step.selector.trim())
      throw Error('Invalid audit step');
    if (step.match !== undefined && (step.action !== 'text' || !['exact', 'contains'].includes(step.match)))
      throw Error('Only text supports match: exact or contains');
    if (['absent', 'visible', 'focus'].includes(step.action) && step.value !== undefined)
      throw Error('Unexpected value on ' + step.action);
    if (
      ['text', 'value', 'press', 'select', 'fill', 'attr'].includes(step.action) &&
      (typeof step.value !== 'string' ||
        (step.action === 'text' && !step.value.trim()) ||
        (step.action === 'press' && !step.value))
    )
      throw Error('Missing expected value');
    if (step.action === 'attr' && !step.name) throw Error('Missing attribute');
    if (step.action === 'count' && (!Number.isInteger(step.value) || step.value < 0))
      throw Error('Invalid count');
  }
  if (
    !Array.isArray(spec.widths) ||
    !spec.widths.length ||
    spec.widths.some((w) => !Number.isInteger(w) || w < 240 || w > 4000)
  )
    throw Error('Supply viewport widths (240–4000)');
}

// Read visibility and the asserted value together, even when the UI replaces a
// node between frames. "Visible" means rendered, not necessarily in the viewport.
function readAssertion(nodes, { action, name }) {
  const visible = nodes.filter((node) => {
    if (!node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const { width, height } = node.getBoundingClientRect();
    return width > 0 && height > 0;
  });
  if (action === 'count') return visible.length;
  if (action === 'absent') return visible.length === 0;
  if (visible.length !== 1) return { visible: visible.length, matched: nodes.length };
  const node = visible[0];
  const isField = node.matches('input,textarea,select');
  switch (action) {
    case 'visible':
      return true;
    case 'text':
      return (isField ? node.value : node.innerText).trim();
    case 'value':
      if (!isField) throw Error('Expected input, textarea or select for action "value"');
      return node.value;
    case 'attr':
      return node.getAttribute(name);
    case 'focus':
      return node === document.activeElement;
  }
}

async function execute(page, step) {
  const { action, selector, value } = step;
  const target = page.locator(selector);
  switch (action) {
    case 'click':
      return target.click();
    case 'press':
      return target.press(value);
    case 'select':
      return target.selectOption(value);
    case 'fill':
      return target.fill(value);
    default: {
      const expected = action === 'text' ? value.trim() : (value ?? true);
      const deadline = Date.now() + (['visible', 'absent'].includes(action) ? 3200 : 2200);
      let actual;
      do {
        actual = await target.evaluateAll(readAssertion, { action, name: step.name });
        if (
          step.match === 'contains'
            ? typeof actual === 'string' && actual.includes(expected)
            : actual === expected
        )
          return;
        await page.waitForTimeout(40);
      } while (Date.now() < deadline);
      throw Error(
        'Expected ' +
          (step.match === 'contains' ? 'substring ' : '') +
          JSON.stringify(expected) +
          ', received ' +
          JSON.stringify(actual)?.slice(0, 240),
      );
    }
  }
}

function resolveLocalFixture(filename) {
  const abs = path.resolve(filename);
  const base = fs.realpathSync(path.dirname(abs));
  const bodies = new Map();
  function asset(rel) {
    if (bodies.has(rel)) return bodies.get(rel);
    const file = fs.realpathSync(path.resolve(base, rel));
    if (file !== base && !file.startsWith(base + path.sep))
      throw Error('Keep the fixture inside the case directory');
    const body = fs.readFileSync(file);
    bodies.set(rel, body);
    return body;
  }
  return { abs, base, asset };
}

async function openIsolatedPage(browser, asset, url, width) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(3200);
  const errors = [];
  const consoleErrors = [];
  const resources = Object.create(null);
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 400));
  });
  await page.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('**/*', async (route) => {
    const reqUrl = route.request().url();
    if (!reqUrl.startsWith(example)) return route.abort();
    try {
      const rel = decodeURIComponent(new URL(reqUrl).pathname.slice(1));
      const body = asset(rel);
      resources[rel] = digest(body);
      await route.fulfill({
        body,
        contentType:
          {
            '.css': 'text/css',
            '.mjs': 'text/javascript',
            '.js': 'text/javascript',
            '.html': 'text/html; charset=utf-8',
            '.json': 'application/json',
            '.svg': 'image/svg+xml',
          }[path.extname(rel)] || 'application/octet-stream',
      });
    } catch {
      errors.push('Failed to load local resource ' + new URL(reqUrl).pathname.slice(1));
      await route.abort();
    }
  });
  return { page, errors, consoleErrors, resources };
}

// Generated projects must not validate an old bundle after a source edit.
// Plain hand-written cases do not need a build manifest.
function preparedClient(asset) {
  try {
    const manifest = JSON.parse(asset('.preview-manifest.json'));
    for (const key of ['client.js', '.preview-host.js', 'tasks/inspector/client.js', 'preview.html'])
      if (!manifest[key]) throw Error('Missing input ' + key);
    for (const [file, expected] of Object.entries(manifest))
      if (digest(asset(file)) !== expected) throw Error('Changed input ' + file);
    return manifest['client.js'];
  } catch (error) {
    throw Error(
      'Unverified or stale build. Run node prepare.mjs in the generated project. ' + error.message,
    );
  }
}

export async function replay(browser, filename, spec, options = {}) {
  validate(spec);
  const { asset } = resolveLocalFixture(filename);
  const clientHash = spec.generatedClient ? preparedClient(asset) : null;
  const documentURL = new URL(spec.html, example);
  if (documentURL.origin !== new URL(example).origin) throw Error('Fixture must be local');
  const html = asset(decodeURIComponent(documentURL.pathname.slice(1)));
  if (options.screenshots) fs.mkdirSync(options.screenshots, { recursive: true });
  const rows = [];
  for (const width of spec.widths) {
    const { page, errors, consoleErrors, resources } = await openIsolatedPage(
      browser,
      asset,
      documentURL.href,
      width,
    );
    let at = -1;
    const row = { width, ok: false, resources, issues: [], review: [] };
    function checkRuntime() {
      if (errors.length || consoleErrors.length) throw Error([...errors, ...consoleErrors].join(' / '));
    }
    try {
      await page.goto(documentURL.href);
      checkRuntime();
      if (clientHash && (resources['client.js'] !== clientHash || !resources['.preview-host.js']))
        throw Error('Preview did not load the prepared local client');
      for (const step of spec.steps) {
        at++;
        await execute(page, step);
        checkRuntime();
        if (step.inspect || at === spec.steps.length - 1) {
          const measurements = await page.evaluate(
            (selectors) => {
              const issues = [],
                review = [];
              if (document.documentElement.scrollWidth > innerWidth + 1)
                issues.push({
                  kind: 'page-overflow',
                  pixels: document.documentElement.scrollWidth - innerWidth,
                });
              for (const selector of selectors) {
                const nodes = [...document.querySelectorAll(selector)].filter(
                  (n) =>
                    n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
                    n.getClientRects().length,
                );
                if (!nodes.length) issues.push({ selector, kind: 'missing' });
                nodes.forEach((node, index) => {
                  if (
                    node.scrollWidth > node.clientWidth + 1 ||
                    node.scrollHeight > node.clientHeight + 1
                  ) {
                    const entry = {
                      kind: 'overflow',
                      selector,
                      index,
                      extraX: node.scrollWidth - node.clientWidth,
                      extraY: node.scrollHeight - node.clientHeight,
                    };
                    if (getComputedStyle(node).textOverflow === 'ellipsis')
                      review.push({ ...entry, question: '截断后还能区分不同对象吗？' });
                    issues.push(entry);
                  }
                });
              }
              return { issues, review };
            },
            step.inspect || spec.inspect || [],
          );
          row.issues.push(...measurements.issues.map((i) => ({ ...i, at })));
          row.review.push(...measurements.review);
          if (row.issues.length) throw Error(JSON.stringify(row.issues[0]));
        }
      }
      checkRuntime();
      row.ok = true;
    } catch (error) {
      row.failed = {
        index: at,
        step: spec.steps[at] ?? null,
        actual: error.message.slice(0, 450),
        fix:
          errors.length || consoleErrors.length
            ? '检查页面脚本、依赖文件和控制台报错。'
            : row.issues.length
              ? '检查容器最小宽度、对象换行和关键内容的可见性。'
              : '检查事件是否更新业务状态，保留原断言并重跑。',
      };
      if (options.screenshots)
        await page.screenshot({ path: path.join(options.screenshots, width + '.png') });
    } finally {
      await page.close();
    }
    rows.push(row);
  }
  return {
    schema: 'dsh-ui/audit/2',
    ...(clientHash ? { clientHash } : {}),
    ok: rows.every((r) => r.ok),
    engine: browser.version(),
    scope: 'local-browser-only',
    source: documentURL.href.slice(example.length),
    caseHash: digest(JSON.stringify(spec)),
    htmlHash: digest(html),
    firstFailure: rows.find((r) => !r.ok)?.width ?? null,
    rows,
  };
}

function parseWidths(raw) {
  if (!raw) return [300, 320, 480, 560, 1080];
  const widths = (Array.isArray(raw) ? raw : String(raw).split(',')).map((v) => Number(String(v).trim()));
  if (!widths.length || widths.some((w) => !Number.isInteger(w) || w < 240 || w > 4000))
    throw Error('Supply viewport widths (240–4000)');
  return widths;
}

function parseThemes(raw) {
  if (!raw) return ['light', 'dark'];
  const themes = (Array.isArray(raw) ? raw : String(raw).split(',')).map((v) => String(v).trim());
  if (!themes.length || themes.some((t) => !['light', 'dark'].includes(t)))
    throw Error('Supply themes from light,dark');
  return themes;
}

function buildScanFixHints(rows) {
  const kinds = new Set(rows.flatMap((r) => r.issues.map((i) => i.kind)));
  const hints = [];
  if (kinds.has('runtime-error') || kinds.has('console-error'))
    hints.push('Fix uncaught runtime or console errors before shipping.');
  if (kinds.has('page-overflow') || kinds.has('clipped-content'))
    hints.push('Use @container inline-size queries, min-width: 0 on flex items, and wrap long paths/text.');
  if (kinds.has('missing-accessible-name'))
    hints.push('Add visible text, aria-label, or title to every interactive button, link, and switch.');
  if (kinds.has('low-contrast'))
    hints.push(
      'Map text colors to --dsw-alias-* or --dui-ink* tokens so both Light and Dark pass >= 4.5:1 (>= 3.0:1 large).',
    );
  return hints;
}

export async function scanHtml(browser, filename, options = {}) {
  const widths = parseWidths(options.widths);
  const themes = parseThemes(options.themes);
  const resolved =
    fs.existsSync(path.resolve(filename)) && fs.statSync(path.resolve(filename)).isDirectory()
      ? path.join(path.resolve(filename), 'index.html')
      : filename;
  const { abs, asset } = resolveLocalFixture(resolved);
  const rel = path.basename(abs);
  const documentURL = new URL(encodeURIComponent(rel), example);
  const html = asset(rel);
  if (options.screenshots) fs.mkdirSync(options.screenshots, { recursive: true });
  const rows = [];
  for (const theme of themes) {
    for (const width of widths) {
      const { page, errors, consoleErrors, resources } = await openIsolatedPage(
        browser,
        asset,
        documentURL.href,
        width,
      );
      const row = { theme, width, ok: false, resources, issues: [], review: [] };
      try {
        await page.goto(documentURL.href, { waitUntil: 'load' });
        await page.evaluate(async (mode) => {
          const settle = document.createElement('style');
          settle.textContent = '*,*::before,*::after{transition:none!important}';
          document.head?.appendChild(settle);
          if (mode === 'dark') {
            document.body?.setAttribute('data-ds-dark-theme', 'true');
            document.documentElement.setAttribute('data-theme', 'dark');
          } else {
            document.body?.removeAttribute('data-ds-dark-theme');
            if (document.documentElement.getAttribute('data-theme') === 'dark')
              document.documentElement.setAttribute('data-theme', 'light');
          }
          getComputedStyle(document.documentElement).color;
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          settle.remove();
        }, theme);

        for (const msg of errors) row.issues.push({ kind: 'runtime-error', message: msg });
        for (const msg of consoleErrors) row.issues.push({ kind: 'console-error', message: msg });

        const measured = await page.evaluate((mode) => {
          const issues = [];
          const review = [];
          const describe = (el) => {
            const tag = el.tagName.toLowerCase();
            const id = el.id ? '#' + el.id : '';
            const cls =
              typeof el.className === 'string' && el.className.trim()
                ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
                : '';
            const dt = el.getAttribute('data-test') ? `[data-test="${el.getAttribute('data-test')}"]` : '';
            return tag + id + dt + cls;
          };
          const isVisible = (el) => {
            if (!el.getClientRects().length) return false;
            if (el.closest('dialog:not([open])')) return false;
            const closedDetails = el.closest('details:not([open])');
            if (closedDetails) {
              const summary = closedDetails.querySelector(':scope > summary');
              if (!summary || !summary.contains(el)) return false;
            }
            const st = getComputedStyle(el);
            if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) < 0.05)
              return false;
            const r = el.getBoundingClientRect();
            return r.width > 0.5 && r.height > 0.5;
          };
          const parseColor = (raw) => {
            if (!raw || raw === 'transparent') return null;
            const m = raw.match(
              /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)$/i,
            );
            if (m) {
              const a = m[4] === undefined ? 1 : Number(m[4]);
              return [Number(m[1]), Number(m[2]), Number(m[3]), a];
            }
            const s = raw.match(
              /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)$/i,
            );
            if (s) {
              const a = s[4] === undefined ? 1 : Number(s[4]);
              return [Number(s[1]) * 255, Number(s[2]) * 255, Number(s[3]) * 255, a];
            }
            return null;
          };
          const lum = ([r, g, b]) => {
            const c = [r, g, b]
              .map((n) => n / 255)
              .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
            return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          };
          const ratio = (fg, bg) => {
            const a = lum(fg);
            const b = lum(bg);
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          };
          const effectiveBg = (el) => {
            const layers = [];
            let cur = el;
            let base = null;
            while (cur && cur.nodeType === 1) {
              const st = getComputedStyle(cur);
              if (st.backgroundImage && st.backgroundImage !== 'none') return null;
              const parsed = parseColor(st.backgroundColor);
              if (parsed && parsed[3] >= 0.99) {
                base = parsed;
                break;
              }
              if (parsed && parsed[3] > 0.01) layers.push(parsed);
              cur = cur.parentElement;
            }
            if (!base) base = mode === 'light' ? [255, 255, 255, 1] : null;
            if (!base) return null;
            let out = [base[0], base[1], base[2], 1];
            for (let i = layers.length - 1; i >= 0; i--) {
              const [r, g, b, a] = layers[i];
              out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a), 1];
            }
            return out;
          };

          if (document.documentElement.scrollWidth > innerWidth + 1) {
            issues.push({
              kind: 'page-overflow',
              pixels: document.documentElement.scrollWidth - innerWidth,
            });
          }

          const interactive = [
            ...document.querySelectorAll('button,[role="button"],a[href],[role="switch"]'),
          ];
          for (const el of interactive) {
            if (!isVisible(el)) continue;
            const labelledBy = (el.getAttribute('aria-labelledby') || '')
              .split(/\s+/)
              .map((id) => document.getElementById(id)?.textContent?.trim() || '')
              .join(' ')
              .trim();
            const imgAlt = el.querySelector('img[alt]')?.getAttribute('alt')?.trim() || '';
            const accessible =
              (el.innerText || '').trim() ||
              (el.getAttribute('aria-label') || '').trim() ||
              labelledBy ||
              (el.getAttribute('title') || '').trim() ||
              imgAlt;
            if (!accessible) {
              issues.push({ kind: 'missing-accessible-name', selector: describe(el) });
            }
          }

          const seenClip = new Set();
          const clipCandidates = [
            ...document.querySelectorAll(
              'h1,h2,h3,h4,h5,h6,p,span,label,small,strong,code,pre,a,button,[role="button"],[role="radio"],[role="tab"],[data-path],[data-item],.path,li,td,th',
            ),
          ];
          for (const node of clipCandidates) {
            if (!isVisible(node) || node.closest('[aria-hidden="true"]')) continue;
            const st = getComputedStyle(node);
            const tag = node.tagName.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') continue;
            const scrollXAllowed = st.overflowX === 'auto' || st.overflowX === 'scroll';
            const scrollYAllowed = st.overflowY === 'auto' || st.overflowY === 'scroll';
            const extraX = node.scrollWidth - node.clientWidth;
            const extraY = node.scrollHeight - node.clientHeight;
            const text = (node.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80);
            const sel = describe(node);

            if (st.textOverflow === 'ellipsis' && extraX > 1) {
              const key = 'ell|' + sel + '|' + text;
              if (!seenClip.has(key)) {
                seenClip.add(key);
                review.push({
                  kind: 'ellipsis-truncation',
                  selector: sel,
                  extraX,
                  text,
                  question: '截断后还能区分不同对象吗？',
                });
              }
              continue;
            }
            if (
              !scrollXAllowed &&
              (st.overflowX === 'hidden' || st.overflowX === 'clip') &&
              extraX > 2 &&
              text
            ) {
              const key = 'clipX|' + sel + '|' + text;
              if (!seenClip.has(key)) {
                seenClip.add(key);
                issues.push({ kind: 'clipped-content', selector: sel, extraX, extraY: 0, text });
              }
            } else if (
              !scrollYAllowed &&
              (st.overflowY === 'hidden' || st.overflowY === 'clip') &&
              extraY > 2 &&
              (!st.webkitLineClamp || st.webkitLineClamp === 'none') &&
              text
            ) {
              const key = 'clipY|' + sel + '|' + text;
              if (!seenClip.has(key)) {
                seenClip.add(key);
                issues.push({ kind: 'clipped-content', selector: sel, extraX: 0, extraY, text });
              }
            }
          }

          const seenContrast = new Set();
          const allEls = [...document.querySelectorAll('body *')];
          for (const node of allEls) {
            if (!isVisible(node) || node.closest('[aria-hidden="true"],[disabled],[aria-disabled="true"]'))
              continue;
            const hasDirectText = [...node.childNodes].some(
              (n) => n.nodeType === 3 && n.nodeValue.trim().length > 0,
            );
            if (!hasDirectText) continue;
            const st = getComputedStyle(node);
            if (Number(st.opacity) < 0.99) continue;
            const fg = parseColor(st.color);
            if (!fg || fg[3] < 0.99) continue;
            const bg = effectiveBg(node);
            if (!bg) continue;
            const fontSize = parseFloat(st.fontSize) || 14;
            const fontWeight = parseInt(st.fontWeight, 10) || 400;
            const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
            const minRatio = isLarge ? 3.0 : 4.5;
            const r = ratio(fg, bg);
            if (r < minRatio) {
              const sel = describe(node);
              const dedupKey = sel + '|' + st.color + '|' + bg.slice(0, 3).join(',');
              if (!seenContrast.has(dedupKey)) {
                seenContrast.add(dedupKey);
                issues.push({
                  kind: 'low-contrast',
                  selector: sel,
                  ratio: Number(r.toFixed(2)),
                  minRatio,
                  fg: st.color,
                  bg: `rgb(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])})`,
                  text: (node.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60),
                });
              }
            }
          }

          return { issues, review };
        }, theme);

        row.issues.push(...measured.issues);
        row.review.push(...measured.review);
        row.ok = row.issues.length === 0;
        if (options.screenshots && (!row.ok || options.allScreenshots)) {
          await page.screenshot({ path: path.join(options.screenshots, `${theme}-${width}.png`) });
        }
      } catch (err) {
        row.issues.push({ kind: 'runtime-error', message: err.message.slice(0, 400) });
      } finally {
        await page.close();
      }
      rows.push(row);
    }
  }
  const firstBad = rows.find((r) => !r.ok);
  const passed = rows.filter((r) => r.ok).length;
  return {
    schema: 'dsh-ui/scan/1',
    ok: passed === rows.length,
    engine: browser.version(),
    scope: 'local-browser-only',
    source: rel,
    htmlHash: digest(html),
    widths,
    themes,
    firstFailure: firstBad ? { theme: firstBad.theme, width: firstBad.width } : null,
    summary: {
      checks: rows.length,
      passed,
      failed: rows.length - passed,
      reviewItems: rows.reduce((sum, r) => sum + r.review.length, 0),
    },
    fixHints: buildScanFixHints(rows),
    rows,
  };
}

function loadPlaywright() {
  try {
    return createRequire(path.resolve('package.json'))('playwright');
  } catch {
    throw Error(
      'Install playwright as a development dependency in the working directory and install chromium --only-shell.',
    );
  }
}

export async function audit(filename, flags = {}) {
  if (!flags.trust)
    throw Error('Review the fixture first. --trust executes its code in a disposable browser context.');
  if (!filename) throw Error('Expected a case.json');
  const spec = JSON.parse(read(filename));
  validate(spec);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  try {
    const result = await replay(browser, filename, spec, flags);
    return { ...result, rerun: ['dsh-ui', 'audit', filename, '--trust'] };
  } finally {
    await browser.close();
  }
}

export async function scan(filename, flags = {}) {
  if (!flags.trust)
    throw Error('Review the fixture first. --trust executes its code in a disposable browser context.');
  if (!filename) throw Error('Expected an HTML file');
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  try {
    const result = await scanHtml(browser, filename, {
      widths: flags.widths,
      themes: flags.themes,
      screenshots: flags.screenshots,
      allScreenshots: !!flags['all-screenshots'],
    });
    return {
      ...result,
      rerun: [
        'dsh-ui',
        'scan',
        filename,
        '--trust',
        '--widths',
        result.widths.join(','),
        '--themes',
        result.themes.join(','),
      ],
    };
  } finally {
    await browser.close();
  }
}
