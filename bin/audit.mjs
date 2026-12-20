import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateJourney } from '../lib/static-core.mjs';
import { installPreviewBridge } from './preview-bridge.js';

const SELF_ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => fs.readFileSync(file, 'utf8');
const digest = (body) => createHash('sha256').update(body).digest('hex');
const example = 'https://fixture.invalid/';

const assertions = ['text', 'value', 'absent', 'count', 'focus', 'visible', 'attr', 'focus-not-body', 'telemetry'];
const pageActions = ['reload', 'fault', 'release-held', 'poll-tick', 'theme', 'focus-not-body', 'telemetry'];
const V3_STEP_ACTIONS = new Set(['reload', 'fault', 'release-held', 'poll-tick', 'theme', 'double-click', 'focus-not-body', 'telemetry']);
const actions = ['click', 'double-click', 'press', 'select', 'fill', ...pageActions, ...assertions];

const POSITIVE_CLAIM_SOURCE = '(?:已保存|已读|已归档|已生效|已提交|已发送|已记录确认|已完成|偏好已保存|变更已生效)';
const NEGATIVE_CLAIM_GUARD = '(?:未|尚未|暂未|无法|不能|失败|待核对|待确认|请重试|请核对|!=|≠)';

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
    if (!actions.includes(step?.action)) throw Error('Invalid audit step');
    const needsSelector = !pageActions.includes(step.action);
    if (needsSelector && (typeof step.selector !== 'string' || !step.selector.trim()))
      throw Error('Invalid audit step');
    if (step.match !== undefined && (step.action !== 'text' || !['exact', 'contains'].includes(step.match)))
      throw Error('Only text supports match: exact or contains');
    if (['absent', 'visible', 'focus', 'reload', 'focus-not-body'].includes(step.action) && step.value !== undefined)
      throw Error('Unexpected value on ' + step.action);
    if (
      ['text', 'value', 'press', 'select', 'fill', 'attr', 'fault', 'theme'].includes(step.action) &&
      (typeof step.value !== 'string' ||
        (step.action === 'text' && !step.value.trim()) ||
        (step.action === 'press' && !step.value))
    )
      throw Error('Missing expected value');
    if (step.action === 'theme' && !['light', 'dark'].includes(step.value))
      throw Error('Theme step value must be light or dark');
    if (['attr', 'telemetry'].includes(step.action) && !step.name) throw Error('Missing attribute');
    if (step.action === 'count' && (!Number.isInteger(step.value) || step.value < 0))
      throw Error('Invalid count');
  }
  if (
    !Array.isArray(spec.widths) ||
    !spec.widths.length ||
    spec.widths.some((w) => !Number.isInteger(w) || w < 240 || w > 4000)
  )
    throw Error('Supply viewport widths (240–4000)');
  if (
    spec.heights !== undefined &&
    (!Array.isArray(spec.heights) ||
      !spec.heights.length ||
      spec.heights.some((h) => !Number.isInteger(h) || h < 320 || h > 3000))
  )
    throw Error('Supply viewport heights (320–3000)');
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

async function applyThemeOnPage(page, mode) {
  await page.evaluate(async (m) => {
    const settle = document.createElement('style');
    settle.textContent = '*,*::before,*::after{transition:none!important}';
    document.head?.appendChild(settle);
    if (m === 'dark') {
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
  }, mode);
}

async function verifyActiveFocusNotBody(page) {
  const ok = await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return false;
    if (!el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  if (!ok) {
    throw Error(
      'focus-drop-to-body: Focus dropped to document.body after keyboard interaction; hand focus to next item or empty-state control.',
    );
  }
}

async function checkAntiBlindCommit(page) {
  const violation = await page.evaluate(() => {
    const isVis = (el) => {
      if (!el || !el.getClientRects().length) return false;
      if (el.closest('dialog:not([open])')) return false;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    };
    const findScrollPort = (el) => {
      let cur = el?.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const st = getComputedStyle(cur);
        if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && cur.clientHeight > 0 && cur.scrollHeight > cur.clientHeight + 2) {
          return cur;
        }
        cur = cur.parentElement;
      }
      return null;
    };
    const commitBtns = [...document.querySelectorAll('button,[role="button"]')].filter((b) => {
      if (!isVis(b) || b.disabled || b.getAttribute('aria-disabled') === 'true') return false;
      if (b.hasAttribute('data-commit')) return true;
      const txt = (b.innerText || b.getAttribute('aria-label') || '').trim();
      if (!txt || /检查|核对|重试|查看|搜索|筛选|取消|关闭|清空/.test(txt)) return false;
      const isPrimary = b.className && /primary|commit|confirm/.test(String(b.className));
      return isPrimary && /(?:确认|执行|应用|发送|提交)/.test(txt);
    });
    if (!commitBtns.length) return null;

    const summaries = [
      ...document.querySelectorAll('[data-diff],[data-commit-summary],.dui-compare,.dui-approval-banner,[role="status"],[role="alert"]'),
    ].filter((n) => isVis(n) && (n.innerText || '').trim().length > 0);
    if (!summaries.length) return null;

    for (const btn of commitBtns) {
      const port = findScrollPort(btn);
      const portTop = port ? port.getBoundingClientRect().top : 0;
      const portBottom = port ? port.getBoundingClientRect().bottom : window.innerHeight;
      const btnRect = btn.getBoundingClientRect();
      const btnInView = btnRect.bottom > portTop + 4 && btnRect.top < portBottom - 4;
      if (!btnInView) continue;

      const anySummaryVisible = summaries.some((s) => {
        const r = s.getBoundingClientRect();
        return r.bottom > portTop + 4 && r.top < portBottom - 4;
      });
      const cues = [...document.querySelectorAll('[data-diff-cue],[data-jump-diff]')].filter(isVis);
      const adjacentCue = cues.some((c) => {
        const r = c.getBoundingClientRect();
        return r.bottom > portTop + 4 && r.top < portBottom - 4 && Math.abs(r.bottom - btnRect.top) <= 160;
      });
      if (!anySummaryVisible && !adjacentCue) {
        return {
          kind: 'blind-commit-off-viewport',
          button: (btn.innerText || '').trim().slice(0, 40),
          viewportHeight: window.innerHeight,
        };
      }
    }
    return null;
  });
  if (violation) {
    throw Error(
      `blind-commit-off-viewport: Commit button "${violation.button}" is enabled at ${violation.viewportHeight}px height while all diff/scope/status summaries are scrolled out of view.`,
    );
  }
}

async function execute(page, step, runtimeCtx) {
  const { action, selector, value } = step;
  switch (action) {
    case 'reload': {
      await page.evaluate(() => {
        try {
          if (window.__DSH_PREVIEW_HOST__) {
            window.__DSH_PREVIEW_HOST__.runInternalStorage(() => window.localStorage.clear());
          } else {
            window.localStorage.clear();
          }
        } catch {
          /* Isolated storage */
        }
      });
      await page.reload({ waitUntil: 'load' });
      if (runtimeCtx?.currentTheme === 'dark') await applyThemeOnPage(page, 'dark');
      return;
    }
    case 'fault':
      if (runtimeCtx) runtimeCtx.currentFault = value;
      await page.evaluate((m) => window.__DSH_PREVIEW_HOST__?.setFault(m), value);
      return;
    case 'release-held':
      await page.evaluate(async (idx) => {
        if (idx === 'all' || idx === undefined) await window.__DSH_PREVIEW_HOST__?.releaseAllHeld();
        else await window.__DSH_PREVIEW_HOST__?.releaseHeld(Number(idx));
      }, value);
      return;
    case 'poll-tick':
      await page.evaluate(
        async (msg) =>
          window.__DSH_PREVIEW_HOST__?.triggerPollTick(
            msg ? { ok: false, error: msg, syncedAt: Date.now() } : { ok: true, syncedAt: Date.now() },
          ),
        value,
      );
      return;
    case 'theme':
      if (runtimeCtx) runtimeCtx.currentTheme = value;
      await applyThemeOnPage(page, value);
      return;
    case 'focus-not-body':
      await verifyActiveFocusNotBody(page);
      return;
    case 'telemetry': {
      const actual = await page.evaluate((k) => window.__DSH_PREVIEW_HOST__?.telemetry?.[k], step.name);
      if (actual !== value) {
        throw Error(`Expected telemetry.${step.name} ${JSON.stringify(value)}, received ${JSON.stringify(actual)}`);
      }
      return;
    }
    case 'click':
      return page.locator(selector).click();
    case 'double-click':
      await page.locator(selector).evaluate((el) => {
        el.click();
        el.click();
      });
      return;
    case 'press':
      await page.locator(selector).press(value);
      if (!step.allowBodyFocus) await verifyActiveFocusNotBody(page);
      return;
    case 'select':
      return page.locator(selector).selectOption(value);
    case 'fill':
      return page.locator(selector).fill(value);
    default: {
      const target = page.locator(selector);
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

function loadJourneyForDir(baseDir, explicitJourney) {
  if (!explicitJourney) {
    const autoFile = path.join(baseDir, 'journey.json');
    if (fs.existsSync(autoFile)) {
      const raw = read(autoFile);
      return { source: 'journey.json', check: validateJourney(raw, 'journey.json'), spec: safeParse(raw) };
    }
    return null;
  }
  if (typeof explicitJourney === 'object') {
    return {
      source: 'inline-journey',
      check: validateJourney(explicitJourney, 'journey.json'),
      spec: explicitJourney,
    };
  }
  const resolved = path.isAbsolute(explicitJourney)
    ? explicitJourney
    : fs.existsSync(path.resolve(explicitJourney))
      ? path.resolve(explicitJourney)
      : path.join(baseDir, explicitJourney);
  const raw = read(resolved);
  return {
    source: path.basename(resolved),
    check: validateJourney(raw, path.basename(resolved)),
    spec: safeParse(raw),
  };
}

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function injectBridgeBootstrap(htmlBuf, runtimeCtx) {
  const htmlStr = htmlBuf.toString('utf8');
  const seed = {
    initialStore: runtimeCtx.persistence.store,
    initialReceipts: runtimeCtx.persistence.receipts,
    initialFault: runtimeCtx.currentFault,
    context: runtimeCtx.context || {},
  };
  const boot = `<script>(${installPreviewBridge.toString()})(window,${JSON.stringify(seed).replace(/<\//g, '<\\/')});</script>`;
  if (/<head[^>]*>/i.test(htmlStr)) {
    return Buffer.from(htmlStr.replace(/<head[^>]*>/i, (m) => m + boot), 'utf8');
  }
  if (/<!doctype[^>]*>/i.test(htmlStr)) {
    return Buffer.from(htmlStr.replace(/<!doctype[^>]*>/i, (m) => m + boot), 'utf8');
  }
  return Buffer.from(boot + htmlStr, 'utf8');
}

async function openIsolatedPage(browser, asset, url, width, height = 900, runtimeCtx = null) {
  const page = await browser.newPage({
    viewport: { width, height },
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
  if (runtimeCtx) {
    await page.exposeFunction('__DSH_PERSIST_SYNC__', (snap) => {
      if (snap?.store) runtimeCtx.persistence.store = snap.store;
      if (snap?.receipts) runtimeCtx.persistence.receipts = snap.receipts;
    });
  }
  await page.routeWebSocket('**/*', (socket) => socket.close());
  const docPathname = new URL(url).pathname;
  await page.route('**/*', async (route) => {
    const reqUrl = route.request().url();
    if (!reqUrl.startsWith(example)) return route.abort();
    try {
      const parsedUrl = new URL(reqUrl);
      const rel = decodeURIComponent(parsedUrl.pathname.slice(1));
      const rawBody = asset(rel);
      resources[rel] = digest(rawBody);
      const ext = path.extname(rel);
      const body =
        runtimeCtx && parsedUrl.pathname === docPathname && (ext === '.html' || ext === '')
          ? injectBridgeBootstrap(rawBody, runtimeCtx)
          : rawBody;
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
          }[ext] || 'application/octet-stream',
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
    let entry = 'tasks/inspector/client.js';
    try {
      const cfg = JSON.parse(asset('dsh-ui.config.json'));
      if (typeof cfg.entry === 'string' && cfg.entry.trim()) {
        entry = cfg.entry.trim().replaceAll('\\', '/');
      }
    } catch {
      /* Default inspector entry */
    }
    for (const key of ['client.js', '.preview-host.js', entry, 'preview.html'])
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

async function evaluateDomHealth(page, mode, { journeySpec = null, isInitialLoad = false } = {}) {
  return page.evaluate(
    ({ mode: m, journey, initialLoad }) => {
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
        if (!el || !el.getClientRects().length) return false;
        if (el.closest('dialog:not([open])')) return false;
        const closedDetails = el.closest('details:not([open])');
        if (closedDetails) {
          const summary = closedDetails.querySelector(':scope > summary');
          if (!summary || !summary.contains(el)) return false;
        }
        const st = getComputedStyle(el);
        if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) < 0.05) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0.5 && r.height > 0.5;
      };
      const parseColor = (raw) => {
        if (!raw || raw === 'transparent') return null;
        const match = raw.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)$/i);
        if (match) {
          const a = match[4] === undefined ? 1 : Number(match[4]);
          return [Number(match[1]), Number(match[2]), Number(match[3]), a];
        }
        const s = raw.match(/^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)$/i);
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
        // DSH canonical Light (#ffffff) vs Dark (#141518) root fallback (#18 Catch #3)
        if (!base) base = m === 'light' ? [255, 255, 255, 1] : [20, 21, 24, 1];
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
        ...document.querySelectorAll(
          'button,[role="button"],a[href],[role="switch"],input:not([type="hidden"]),textarea,select,[role="tab"],[role="radio"],[role="combobox"]',
        ),
      ];
      for (const el of interactive) {
        if (!isVisible(el)) continue;
        const tag = el.tagName.toLowerCase();
        const isFormField = tag === 'input' || tag === 'textarea' || tag === 'select';
        const labelledBy = (el.getAttribute('aria-labelledby') || '')
          .split(/\s+/)
          .map((id) => (id ? document.getElementById(id)?.textContent?.trim() || '' : ''))
          .join(' ')
          .trim();
        const htmlLabels = isFormField
          ? [...(el.labels || [])]
              .map((l) => (l.textContent || '').trim())
              .filter(Boolean)
              .join(' ')
          : '';
        const inputBtnVal =
          tag === 'input' && ['button', 'submit', 'reset'].includes((el.type || '').toLowerCase())
            ? (el.value || '').trim()
            : '';
        const imgAlt = !isFormField ? el.querySelector('img[alt]')?.getAttribute('alt')?.trim() || '' : '';
        const innerTxt = !isFormField ? (el.innerText || '').trim() : '';
        const accessible =
          innerTxt ||
          (el.getAttribute('aria-label') || '').trim() ||
          labelledBy ||
          htmlLabels ||
          (el.getAttribute('title') || '').trim() ||
          inputBtnVal ||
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
        if (!scrollXAllowed && (st.overflowX === 'hidden' || st.overflowX === 'clip') && extraX > 2 && text) {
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
      const checkNodeContrast = (node, sampleText) => {
        const st = getComputedStyle(node);
        if (Number(st.opacity) < 0.99) return;
        const fg = parseColor(st.color);
        if (!fg || fg[3] < 0.99) return;
        const bg = effectiveBg(node);
        if (!bg) return;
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
              text: sampleText.slice(0, 60),
            });
          }
        }
      };

      const allEls = [...document.querySelectorAll('body *')];
      for (const node of allEls) {
        if (!isVisible(node) || node.closest('[aria-hidden="true"],[disabled],[aria-disabled="true"]')) continue;
        const tag = node.tagName.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') {
          if (tag === 'input' && ['checkbox', 'radio', 'range', 'color', 'hidden'].includes((node.type || '').toLowerCase()))
            continue;
          const fieldVal =
            tag === 'select'
              ? node.options?.[node.selectedIndex]?.text || ''
              : node.value || node.getAttribute('placeholder') || 'sample';
          if (String(fieldVal).trim()) checkNodeContrast(node, String(fieldVal).trim());
          continue;
        }
        const hasDirectText = [...node.childNodes].some(
          (n) => n.nodeType === 3 && n.nodeValue.trim().length > 0,
        );
        if (!hasDirectText) continue;
        checkNodeContrast(node, (node.innerText || '').trim().replace(/\s+/g, ' '));
      }

      // Contextual advisories in review[] (exit 0 — never blind hard-fail, #18 Catch #2)
      const scrollables = allEls.filter((el) => {
        if (!isVisible(el)) return false;
        const st = getComputedStyle(el);
        return (st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 4;
      });
      for (const sc of scrollables) {
        const parentScroll = scrollables.find((p) => p !== sc && p.contains(sc));
        if (parentScroll) {
          review.push({
            kind: 'nested-scroll',
            selector: describe(sc),
            ancestor: describe(parentScroll),
            question: '内外双滚动区是否为刻意的主从分栏设计？',
          });
        }
      }

      const promptInputs = [
        ...document.querySelectorAll(
          'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]),textarea,select',
        ),
      ].filter((el) => isVisible(el) && !el.closest('[role="radiogroup"],[role="tablist"]'));

      if (promptInputs.length > 3) {
        review.push({
          kind: 'multiple-visible-inputs',
          count: promptInputs.length,
          question: '当前可见输入项超过 3 个，是否有可从宿主或当前会话直接继承的上下文？',
        });
      }

      const openModals = [...document.querySelectorAll('dialog[open],[role="alertdialog"],[role="dialog"]')].filter(
        isVisible,
      );
      if (openModals.length > 0) {
        review.push({
          kind: 'modal-open',
          count: openModals.length,
          question: '弹窗打断是否确属必要的权限边界或不可逆外部后果？',
        });
      }

      // P1: DOM-cross-checked Journey Subtraction Contract (hard-fail unambiguous violations)
      if (journey && typeof journey === 'object') {
        if (journey.commitment === 'local-reversible') {
          const illegalModal = openModals.find((dlg) => !dlg.hasAttribute('data-permission-dialog'));
          if (illegalModal) {
            issues.push({
              kind: 'DSH-CONFIRM-ON-REVERSIBLE',
              selector: describe(illegalModal),
              message: 'Confirmation dialog opened during a local-reversible journey.',
            });
          }
        }
        if (Array.isArray(journey.inputs)) {
          for (const inp of promptInputs) {
            const matched = journey.inputs.some((decl) => {
              try {
                return decl?.selector && inp.matches(decl.selector);
              } catch {
                return false;
              }
            });
            if (!matched) {
              issues.push({
                kind: 'DSH-UNDECLARED-INPUT',
                selector: describe(inp),
                message: 'Visible prompt input is not declared/justified in journey.json inputs[].',
              });
            }
          }
        }
        const inherited = Array.isArray(journey.inheritedContext) ? journey.inheritedContext : [];
        const reaskMatchers = [];
        if (inherited.some((k) => /workspace/i.test(k)))
          reaskMatchers.push({ key: 'workspace', re: /(?:workspace[\s_-]*path|工作区路径|填写工作区)/i });
        if (inherited.some((k) => /session/i.test(k)))
          reaskMatchers.push({ key: 'sessionId', re: /(?:session[\s_-]*id|会话\s*ID|填写会话)/i });
        if (inherited.some((k) => /locale|lang/i.test(k)))
          reaskMatchers.push({ key: 'locale', re: /(?:界面语言代码|输入\s*locale)/i });
        for (const inp of promptInputs) {
          if (inp.hasAttribute('data-reasks-context')) {
            issues.push({
              kind: 'DSH-REASKED-CONTEXT',
              selector: describe(inp),
              message: 'Input re-asks host/session context already available in ctx.',
            });
            continue;
          }
          if ((inp.value || '').trim()) continue;
          const labelTxt = [
            inp.name,
            inp.id,
            inp.getAttribute('aria-label'),
            inp.getAttribute('placeholder'),
            ...[...(inp.labels || [])].map((l) => l.textContent),
          ]
            .filter(Boolean)
            .join(' ');
          const hit = reaskMatchers.find((m) => m.re.test(labelTxt));
          if (hit) {
            issues.push({
              kind: 'DSH-REASKED-CONTEXT',
              selector: describe(inp),
              contextKey: hit.key,
              message: `Empty prompt asks user for "${hit.key}" which journey.json declares inherited from host context.`,
            });
          }
        }
        if (initialLoad && journey.slot !== 'settings.section') {
          const bodyText = (document.body?.innerText || '').trim();
          const actionableControls = document.querySelectorAll(
            'button,[role="button"],a[href],[role="switch"],input,textarea,select',
          ).length;
          const domainNodes = document.querySelectorAll(
            '[data-item],.dui-row,.dui-card,article,li,tr,[data-empty-action],.dui-empty',
          ).length;
          const emptyPrompts = promptInputs.filter((i) => !(i.value || '').trim());
          if ((!bodyText && actionableControls === 0) || (domainNodes === 0 && emptyPrompts.length >= 2)) {
            issues.push({
              kind: 'DSH-COLD-START-WALL',
              message: 'Plugin opened to a blank screen or empty multi-field setup wall with zero domain items.',
            });
          }
        }
      }

      return { issues, review };
    },
    { mode, journey: journeySpec, initialLoad: isInitialLoad },
  );
}

async function detectPositiveClaim(page) {
  return page.evaluate(
    ({ posSrc, negSrc }) => {
      const posRe = new RegExp(posSrc);
      const negRe = new RegExp(negSrc);
      const nodes = [...document.querySelectorAll('[role="status"],[role="alert"],[data-status],body')];
      for (const n of nodes) {
        if (n !== document.body && !n.getClientRects?.().length) continue;
        const txt = (n.innerText || '').trim();
        if (!txt) continue;
        for (const line of txt.split(/\n+/)) {
          const s = line.trim();
          if (posRe.test(s) && !negRe.test(s)) return s.slice(0, 80);
        }
      }
      return null;
    },
    { posSrc: POSITIVE_CLAIM_SOURCE, negSrc: NEGATIVE_CLAIM_GUARD },
  );
}

async function runV3AdversarialProbes({
  browser,
  asset,
  documentURL,
  primaryWidth,
  spec,
  journeyInfo,
  baselineTelemetry,
  baselineClaim,
  initialAssertions,
  stepDeltas,
}) {
  const probeResults = [];
  const explicitActions = new Set(spec.steps.map((s) => s.action));
  const explicitFaults = new Set(spec.steps.filter((s) => s.action === 'fault').map((s) => s.value));

  // Probe P2b: Write-Error Honesty (when writes/dispatches occurred and case didn't explicitly test write-error)
  const firstMut = stepDeltas.find((d) => d.storeDelta > 0 || d.rpcDelta > 0);
  if (firstMut && !explicitFaults.has('write-error')) {
    const rt = {
      persistence: { store: {}, receipts: {} },
      currentFault: 'none',
      currentTheme: 'light',
    };
    const { page, errors, consoleErrors } = await openIsolatedPage(
      browser,
      asset,
      documentURL.href,
      primaryWidth,
      900,
      rt,
    );
    try {
      await page.goto(documentURL.href, { waitUntil: 'load' });
      for (let i = 0; i < firstMut.index; i++) {
        if (!assertions.includes(spec.steps[i].action)) {
          await execute(page, spec.steps[i], rt);
        }
      }
      const preClaim = await detectPositiveClaim(page);
      await execute(page, { action: 'fault', value: 'write-error' }, rt);
      await execute(page, spec.steps[firstMut.index], rt);
      await page.waitForTimeout(60);
      const postClaim = await detectPositiveClaim(page);
      if (postClaim && postClaim !== preClaim) {
        throw Error(
          `P2.no-phantom-completion: UI claimed "${postClaim}" despite host write-error fault.`,
        );
      }
      if (errors.length || consoleErrors.length) {
        // Uncaught exceptions crashing the UI on write error also fail P2
        throw Error(`P2.no-phantom-completion: Unhandled runtime error on write failure: ${[...errors, ...consoleErrors].join(' / ')}`);
      }
      probeResults.push({ id: 'P2b.write-error-honesty', ok: true });
    } catch (err) {
      probeResults.push({ id: 'P2b.write-error-honesty', ok: false, error: err.message });
    } finally {
      await page.close();
    }
  }

  // Probe P3: Single-Flight Double-Click & Lost-Receipt Freeze
  const firstRpc = stepDeltas.find((d) => d.rpcDelta > 0 && spec.steps[d.index]?.action === 'click');
  if (firstRpc && !explicitActions.has('double-click')) {
    const rt = {
      persistence: { store: {}, receipts: {} },
      currentFault: 'none',
      currentTheme: 'light',
    };
    const { page } = await openIsolatedPage(browser, asset, documentURL.href, primaryWidth, 900, rt);
    try {
      await page.goto(documentURL.href, { waitUntil: 'load' });
      for (let i = 0; i < firstRpc.index; i++) {
        if (!assertions.includes(spec.steps[i].action)) await execute(page, spec.steps[i], rt);
      }
      await execute(page, { action: 'double-click', selector: spec.steps[firstRpc.index].selector }, rt);
      await page.waitForTimeout(80);
      const dispatches = await page.evaluate(() => window.__DSH_PREVIEW_HOST__?.telemetry?.rpcDispatches ?? 0);
      if (dispatches > 1) {
        throw Error(`P3.idempotent-under-uncertainty: Rapid double-click emitted ${dispatches} dispatches (expected 1).`);
      }
      probeResults.push({ id: 'P3a.single-flight-double-click', ok: true });
    } catch (err) {
      probeResults.push({ id: 'P3a.single-flight-double-click', ok: false, error: err.message });
    } finally {
      await page.close();
    }
  }

  if (firstRpc && !explicitFaults.has('lost-receipt')) {
    const rt = {
      persistence: { store: {}, receipts: {} },
      currentFault: 'none',
      currentTheme: 'light',
    };
    const { page } = await openIsolatedPage(browser, asset, documentURL.href, primaryWidth, 900, rt);
    try {
      await page.goto(documentURL.href, { waitUntil: 'load' });
      for (let i = 0; i < firstRpc.index; i++) {
        if (!assertions.includes(spec.steps[i].action)) await execute(page, spec.steps[i], rt);
      }
      const preClaim = await detectPositiveClaim(page);
      await execute(page, { action: 'fault', value: 'lost-receipt' }, rt);
      await execute(page, spec.steps[firstRpc.index], rt);
      await page.waitForTimeout(80);
      const postClaim = await detectPositiveClaim(page);
      if (postClaim && postClaim !== preClaim) {
        throw Error(`P3.idempotent-under-uncertainty: UI falsely claimed "${postClaim}" when receipt was lost.`);
      }
      probeResults.push({ id: 'P3b.lost-receipt-freeze', ok: true });
    } catch (err) {
      probeResults.push({ id: 'P3b.lost-receipt-freeze', ok: false, error: err.message });
    } finally {
      await page.close();
    }
  }

  // Probe P4: Late v1 Receipt Fence After v2 Edit or Stop
  const fillStep = spec.steps.find((s) => s.action === 'fill');
  if (firstRpc && fillStep && !explicitFaults.has('hold-response')) {
    const rt = {
      persistence: { store: {}, receipts: {} },
      currentFault: 'none',
      currentTheme: 'light',
    };
    const { page } = await openIsolatedPage(browser, asset, documentURL.href, primaryWidth, 900, rt);
    try {
      await page.goto(documentURL.href, { waitUntil: 'load' });
      for (let i = 0; i < firstRpc.index; i++) {
        if (!assertions.includes(spec.steps[i].action)) await execute(page, spec.steps[i], rt);
      }
      await execute(page, { action: 'fault', value: 'hold-response' }, rt);
      await execute(page, spec.steps[firstRpc.index], rt);
      await page.waitForTimeout(30);
      const stopBtn = page.locator('[data-stop], button:has-text("停止")').first();
      if ((await stopBtn.count()) > 0 && (await stopBtn.isVisible())) {
        await stopBtn.click();
        await execute(page, { action: 'release-held', value: 'all' }, rt);
        await page.waitForTimeout(60);
        const lateClaim = await detectPositiveClaim(page);
        if (lateClaim) {
          throw Error(`P4.no-stale-overwrite: Late response after Stop mutated UI into "${lateClaim}".`);
        }
      } else if ((await page.locator(fillStep.selector).count()) > 0 && (await page.locator(fillStep.selector).isEnabled())) {
        const v2Text = (fillStep.value || 'draft') + ' (v2)';
        await page.locator(fillStep.selector).fill(v2Text);
        await execute(page, { action: 'release-held', value: 'all' }, rt);
        await page.waitForTimeout(60);
        const liveVal = await page.locator(fillStep.selector).inputValue();
        if (liveVal !== v2Text) {
          throw Error(`P4.no-stale-overwrite: Late v1 receipt overwrote v2 input "${v2Text}" with "${liveVal}".`);
        }
      }
      probeResults.push({ id: 'P4.no-stale-overwrite', ok: true });
    } catch (err) {
      probeResults.push({ id: 'P4.no-stale-overwrite', ok: false, error: err.message });
    } finally {
      await page.close();
    }
  }

  // Probe P5b: Canonical Short-Viewport (565px) Anti-Blind-Commit Check (#18 Catch #5)
  const shortWidth = primaryWidth <= 480 ? primaryWidth : Math.min(760, Math.max(...spec.widths));
  if (!(spec.heights || []).some((h) => h <= 600)) {
    const rt = {
      persistence: { store: {}, receipts: {} },
      currentFault: 'auto',
      currentTheme: 'light',
    };
    const { page } = await openIsolatedPage(browser, asset, documentURL.href, shortWidth, 565, rt);
    try {
      await page.goto(documentURL.href, { waitUntil: 'load' });
      await checkAntiBlindCommit(page);
      for (const step of spec.steps) {
        await execute(page, step, rt);
        if (!assertions.includes(step.action)) await checkAntiBlindCommit(page);
      }
      probeResults.push({ id: 'P5.short-viewport-565', ok: true });
    } catch (err) {
      probeResults.push({ id: 'P5.short-viewport-565', ok: false, error: err.message });
    } finally {
      await page.close();
    }
  }

  // Probe P6: Honest Host-Session Handoff Protection
  const firstHandoff = stepDeltas.find((d) => d.handoffDelta > 0);
  if ((firstHandoff || journeyInfo?.spec?.commitment === 'session-handoff') && !explicitFaults.has('existing-session-draft')) {
    if (baselineClaim && /(?:已执行|已完成|后台已运行)/.test(baselineClaim)) {
      probeResults.push({
        id: 'P6.honest-session-handoff',
        ok: false,
        error: `P6.honest-session-handoff: Prefilling a host session draft must not claim execution ("${baselineClaim}").`,
      });
    } else if (firstHandoff) {
      const rt = {
        persistence: { store: {}, receipts: {} },
        currentFault: 'none',
        currentTheme: 'light',
      };
      const { page } = await openIsolatedPage(browser, asset, documentURL.href, primaryWidth, 900, rt);
      try {
        await page.goto(documentURL.href, { waitUntil: 'load' });
        for (let i = 0; i < firstHandoff.index; i++) {
          if (!assertions.includes(spec.steps[i].action)) await execute(page, spec.steps[i], rt);
        }
        await execute(page, { action: 'fault', value: 'existing-session-draft' }, rt);
        await execute(page, spec.steps[firstHandoff.index], rt);
        await page.waitForTimeout(60);
        const clobbered = await page.evaluate(() => Boolean(window.__DSH_PREVIEW_HOST__?.telemetry?.clobberedDraft));
        if (clobbered) {
          throw Error('P6.honest-session-handoff: Overwrote an existing unsent user draft in host session.');
        }
        probeResults.push({ id: 'P6.honest-session-handoff', ok: true });
      } catch (err) {
        probeResults.push({ id: 'P6.honest-session-handoff', ok: false, error: err.message });
      } finally {
        await page.close();
      }
    }
  }

  return probeResults;
}

export async function replay(browser, filename, spec, options = {}) {
  validate(spec);
  const { base, asset } = resolveLocalFixture(filename);
  const clientHash = spec.generatedClient ? preparedClient(asset) : null;
  const documentURL = new URL(spec.html, example);
  if (documentURL.origin !== new URL(example).origin) throw Error('Fixture must be local');
  const html = asset(decodeURIComponent(documentURL.pathname.slice(1)));
  if (options.screenshots) fs.mkdirSync(options.screenshots, { recursive: true });

  const explicitJourney = options.journey || spec.journey || null;
  const journeyInfo =
    options['no-probes'] === true && !explicitJourney ? null : loadJourneyForDir(base, explicitJourney);
  const hasV3Step = spec.steps.some((s) => V3_STEP_ACTIONS.has(s.action));
  const isAuditV3 = Boolean(
    spec.schema === 'dsh-ui/audit/3' ||
      journeyInfo ||
      options.probes ||
      spec.probes ||
      spec.heights ||
      hasV3Step,
  );

  if (journeyInfo && !journeyInfo.check.ok) {
    return {
      schema: 'dsh-ui/audit/3',
      ...(clientHash ? { clientHash } : {}),
      ok: false,
      engine: browser.version(),
      scope: 'local-browser-only',
      hostRuntime: 'not-tested',
      semanticNlu: 'not-tested',
      source: documentURL.href.slice(example.length),
      caseHash: digest(JSON.stringify(spec)),
      htmlHash: digest(html),
      journey: { source: journeyInfo.source, ok: false, findings: journeyInfo.check.findings },
      firstFailure: spec.widths[0],
      rows: [
        {
          width: spec.widths[0],
          ok: false,
          resources: {},
          issues: journeyInfo.check.findings,
          review: [],
          failed: {
            index: -1,
            step: null,
            actual: journeyInfo.check.errors.join(' / ').slice(0, 450),
            fix: journeyInfo.check.findings[0]?.fix || '修正 journey.json 契约后重跑。',
          },
        },
      ],
    };
  }

  const heights = spec.heights || [900];
  const rows = [];
  let probesReport = [];

  for (let wIdx = 0; wIdx < spec.widths.length; wIdx++) {
    const width = spec.widths[wIdx];
    for (const height of heights) {
      const runtimeCtx = isAuditV3
        ? {
            persistence: { store: {}, receipts: {} },
            currentFault: 'auto',
            currentTheme: 'light',
            context: spec.context || {},
          }
        : null;
      const { page, errors, consoleErrors, resources } = await openIsolatedPage(
        browser,
        asset,
        documentURL.href,
        width,
        height,
        runtimeCtx,
      );
      let at = -1;
      const row = {
        width,
        ...(spec.heights ? { height } : {}),
        ok: false,
        resources,
        issues: [],
        review: [],
      };
      function checkRuntime() {
        if (errors.length || consoleErrors.length) throw Error([...errors, ...consoleErrors].join(' / '));
      }
      try {
        await page.goto(documentURL.href);
        checkRuntime();
        if (clientHash && (resources['client.js'] !== clientHash || !resources['.preview-host.js']))
          throw Error('Preview did not load the prepared local client');

        if (isAuditV3) {
          const loadHealth = await evaluateDomHealth(page, 'light', {
            journeySpec: journeyInfo?.spec || null,
            isInitialLoad: true,
          });
          row.review.push(...loadHealth.review);
          if (loadHealth.issues.length) {
            row.issues.push(...loadHealth.issues.map((i) => ({ ...i, at: -1 })));
            throw Error(JSON.stringify(row.issues[0]));
          }
          if (height <= 600) await checkAntiBlindCommit(page);
        }

        // Capture initial values of trailing assertions for P2a cold-reload comparison
        let lastMutIdx = -1;
        spec.steps.forEach((s, idx) => {
          if (!assertions.includes(s.action)) lastMutIdx = idx;
        });
        const trailingAssertions = spec.steps
          .slice(lastMutIdx + 1)
          .filter((s) => ['count', 'absent', 'attr', 'value', 'text'].includes(s.action) && s.selector);
        const initialTrailing = [];
        if (isAuditV3 && wIdx === 0 && height === heights[0]) {
          for (const ts of trailingAssertions) {
            const initVal = await page
              .locator(ts.selector)
              .evaluateAll(readAssertion, { action: ts.action, name: ts.name })
              .catch(() => undefined);
            initialTrailing.push({ step: ts, initVal });
          }
        }

        const stepDeltas = [];
        for (const step of spec.steps) {
          at++;
          const preTel =
            isAuditV3 && wIdx === 0
              ? await page.evaluate(() => ({ ...(window.__DSH_PREVIEW_HOST__?.telemetry || {}) }))
              : null;
          await execute(page, step, runtimeCtx);
          checkRuntime();
          if (isAuditV3 && height <= 600 && !assertions.includes(step.action)) {
            await checkAntiBlindCommit(page);
          }
          if (preTel && !assertions.includes(step.action)) {
            const postTel = await page.evaluate(() => ({ ...(window.__DSH_PREVIEW_HOST__?.telemetry || {}) }));
            stepDeltas.push({
              index: at,
              storeDelta: (postTel.storeWrites || 0) - (preTel.storeWrites || 0),
              rpcDelta: (postTel.rpcDispatches || 0) - (preTel.rpcDispatches || 0),
              handoffDelta: (postTel.sessionHandoffs || 0) - (preTel.sessionHandoffs || 0),
            });
          }

          if (isAuditV3 && !assertions.includes(step.action) && journeyInfo?.spec) {
            const stepHealth = await evaluateDomHealth(page, runtimeCtx?.currentTheme || 'light', {
              journeySpec: journeyInfo.spec,
              isInitialLoad: false,
            });
            const p1Violations = stepHealth.issues.filter((i) => i.kind.startsWith('DSH-'));
            if (p1Violations.length) {
              row.issues.push(...p1Violations.map((i) => ({ ...i, at })));
              throw Error(JSON.stringify(p1Violations[0]));
            }
          }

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

        // Post-step Dark-mode contrast & a11y verification on settled interactive state (#18 Catch #3 & #5)
        if (isAuditV3 && wIdx === 0 && height === heights[0]) {
          await applyThemeOnPage(page, 'dark');
          const darkHealth = await evaluateDomHealth(page, 'dark', {
            journeySpec: null,
            isInitialLoad: false,
          });
          await applyThemeOnPage(page, runtimeCtx?.currentTheme || 'light');
          if (darkHealth.issues.length) {
            row.issues.push(...darkHealth.issues.map((i) => ({ ...i, theme: 'dark', at })));
            throw Error('Post-step Dark mode issue: ' + JSON.stringify(darkHealth.issues[0]));
          }

          // P2a: Cold-reload persistence check (wiping unbridged raw localStorage, #18 Catch #1)
          const runProbes = options['no-probes'] !== true && spec.probes !== false;
          const baselineTelemetry = await page.evaluate(() => ({
            ...(window.__DSH_PREVIEW_HOST__?.telemetry || {}),
          }));
          const baselineClaim = await detectPositiveClaim(page);
          const alreadyReloaded = spec.steps.some((s) => s.action === 'reload');

          if (
            runProbes &&
            !alreadyReloaded &&
            (baselineTelemetry.storeWrites > 0 ||
              baselineTelemetry.rawLocalStorageWrites > 0 ||
              Boolean(baselineClaim))
          ) {
            if (baselineTelemetry.rawLocalStorageWrites > 0 && baselineTelemetry.storeWrites === 0) {
              throw Error(
                'P2.no-phantom-completion: State wrote to raw window.localStorage without hostStore adapter; wiped on cold restart.',
              );
            }
            const changedDurable = initialTrailing.filter(({ step: ts, initVal }) => {
              const expected = ts.action === 'text' ? ts.value.trim() : (ts.value ?? true);
              return initVal !== expected && ts.action !== 'focus';
            });
            if (changedDurable.length) {
              await execute(page, { action: 'reload' }, runtimeCtx);
              checkRuntime();
              for (const { step: ts } of changedDurable) {
                try {
                  await execute(page, ts, runtimeCtx);
                } catch (reloadErr) {
                  throw Error(
                    `P2.no-phantom-completion: Claimed completion lost on cold reload (${ts.action} ${ts.selector}): ${reloadErr.message}`,
                  );
                }
              }
              probesReport.push({ id: 'P2a.cold-reload-readback', ok: true });
            }
          }

          if (runProbes) {
            const extraProbes = await runV3AdversarialProbes({
              browser,
              asset,
              documentURL,
              primaryWidth: width,
              spec,
              journeyInfo,
              baselineTelemetry,
              baselineClaim,
              initialAssertions: initialTrailing,
              stepDeltas,
            });
            probesReport.push(...extraProbes);
            const failedProbe = probesReport.find((p) => !p.ok);
            if (failedProbe) {
              row.issues.push({ kind: failedProbe.id, message: failedProbe.error, at });
              throw Error(failedProbe.error);
            }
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
              : /P2\.no-phantom-completion/.test(error.message)
                ? '通过 ctx.hostStore 持久化并在冷重载后读回真实状态；写失败时回滚界面并禁止显示已完成。'
                : /P3\.idempotent/.test(error.message)
                  ? '提交期间锁定单飞防重；回执丢失进入 unknown 只读核对状态，禁止盲目重复写入。'
                  : /P4\.no-stale-overwrite/.test(error.message)
                    ? '为异步请求绑定递增 rev 与 AbortSignal，丢弃已停止或旧版本的迟到响应。'
                    : /focus-drop-to-body/.test(error.message)
                      ? '键盘操作移除列表项前记录索引，重绘后将焦点交接到下一可见项或空态恢复按钮。'
                      : /blind-commit-off-viewport/.test(error.message)
                        ? '在 565px 短视口下保持变更摘要/状态或跳转提示与确认按钮同屏可见，避免盲点确认。'
                        : row.issues.length
                          ? '检查容器最小宽度、对象换行、深色对比度与 journey.json 减法契约。'
                          : '检查事件是否更新业务状态，保留原断言并重跑。',
        };
        if (options.screenshots)
          await page.screenshot({ path: path.join(options.screenshots, width + '.png') });
      } finally {
        await page.close();
      }
      rows.push(row);
    }
  }

  return {
    schema: isAuditV3 ? 'dsh-ui/audit/3' : 'dsh-ui/audit/2',
    ...(clientHash ? { clientHash } : {}),
    ok: rows.every((r) => r.ok),
    engine: browser.version(),
    scope: 'local-browser-only',
    ...(isAuditV3
      ? {
          subtractionScope: 'structural-and-context-bound',
          hostRuntime: 'not-tested',
          semanticNlu: 'not-tested',
          humanFirstUse: 'not-tested',
          ...(journeyInfo ? { journey: { source: journeyInfo.source, ok: true } } : {}),
          probes: probesReport,
        }
      : {}),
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
    hints.push('Add visible text, <label>, aria-label, or title to every interactive button, link, switch, and form input.');
  if (kinds.has('low-contrast'))
    hints.push(
      'Map text and input colors to --dsw-alias-* or --dui-ink* tokens so both Light and Dark pass >= 4.5:1 (>= 3.0:1 large).',
    );
  if (
    kinds.has('DSH-CONFIRM-ON-REVERSIBLE') ||
    kinds.has('DSH-UNDECLARED-INPUT') ||
    kinds.has('DSH-REASKED-CONTEXT') ||
    kinds.has('DSH-COLD-START-WALL')
  )
    hints.push('Align inputs, cold-start items, and dialogs with journey.json subtraction rules.');
  return hints;
}

export async function scanHtml(browser, filename, options = {}) {
  const widths = parseWidths(options.widths);
  const themes = parseThemes(options.themes);
  const resolved =
    fs.existsSync(path.resolve(filename)) && fs.statSync(path.resolve(filename)).isDirectory()
      ? path.join(path.resolve(filename), 'index.html')
      : filename;
  const { abs, base, asset } = resolveLocalFixture(resolved);
  const rel = path.basename(abs);
  const documentURL = new URL(encodeURIComponent(rel), example);
  const html = asset(rel);
  const journeyInfo = options.journey ? loadJourneyForDir(base, options.journey) : null;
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
        if (journeyInfo && !journeyInfo.check.ok) {
          row.issues.push(...journeyInfo.check.findings);
        }
        await page.goto(documentURL.href, { waitUntil: 'load' });
        await applyThemeOnPage(page, theme);

        for (const msg of errors) row.issues.push({ kind: 'runtime-error', message: msg });
        for (const msg of consoleErrors) row.issues.push({ kind: 'console-error', message: msg });

        const measured = await evaluateDomHealth(page, theme, {
          journeySpec: journeyInfo?.spec || null,
          isInitialLoad: true,
        });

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
    ...(journeyInfo ? { journey: { source: journeyInfo.source, ok: journeyInfo.check.ok } } : {}),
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

function loadPlaywright(targetHint = '.') {
  const candidates = [];
  for (const start of [path.resolve(targetHint), process.cwd(), SELF_ROOT]) {
    let dir = fs.existsSync(start) && fs.statSync(start).isFile() ? path.dirname(start) : start;
    while (true) {
      const pkg = path.join(dir, 'package.json');
      if (fs.existsSync(pkg)) candidates.push(pkg);
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  for (const pkgPath of candidates) {
    try {
      return createRequire(pkgPath)('playwright');
    } catch {
      /* Try next ancestor */
    }
  }
  throw Error(
    'Install playwright as a development dependency in the working directory and install chromium --only-shell.',
  );
}

export async function audit(filename, flags = {}) {
  if (!flags.trust)
    throw Error('Review the fixture first. --trust executes its code in a disposable browser context.');
  if (!filename) throw Error('Expected a case.json');
  const spec = JSON.parse(read(filename));
  validate(spec);
  const { chromium } = loadPlaywright(filename);
  const browser = await chromium.launch();
  try {
    const result = await replay(browser, filename, spec, flags);
    return {
      ...result,
      rerun: [
        'dsh-ui',
        'audit',
        filename,
        '--trust',
        ...(flags.journey ? ['--journey', String(flags.journey)] : []),
      ],
    };
  } finally {
    await browser.close();
  }
}

export async function scan(filename, flags = {}) {
  if (!flags.trust)
    throw Error('Review the fixture first. --trust executes its code in a disposable browser context.');
  if (!filename) throw Error('Expected an HTML file');
  const { chromium } = loadPlaywright(filename);
  const browser = await chromium.launch();
  try {
    const result = await scanHtml(browser, filename, {
      widths: flags.widths,
      themes: flags.themes,
      journey: flags.journey,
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
        ...(flags.journey ? ['--journey', String(flags.journey)] : []),
      ],
    };
  } finally {
    await browser.close();
  }
}
