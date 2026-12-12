import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

const read = (file) => fs.readFileSync(file, 'utf8');
const digest = (body) => createHash('sha256').update(body).digest('hex');
const example = 'https://fixture.invalid/';
const actions = ['click', 'press', 'select', 'fill', 'text', 'absent', 'count', 'focus', 'visible', 'attr'];
export function validate(spec) {
  if (
    !spec ||
    typeof spec.html !== 'string' ||
    !Array.isArray(spec.steps) ||
    !spec.steps.length ||
    !spec.steps.some((s) => ['text', 'count', 'attr', 'focus', 'absent', 'visible'].includes(s.action))
  )
    throw Error('Supply html and steps with at least one assertion');
  for (const step of spec.steps) {
    if (!actions.includes(step.action) || typeof step.selector !== 'string' || !step.selector)
      throw Error('Invalid audit step');
    if (
      ['text', 'press', 'select', 'fill', 'attr'].includes(step.action) &&
      (typeof step.value !== 'string' || !step.value)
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

async function execute(page, step) {
  const { action, selector, value, name } = step;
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
    case 'visible':
      return target.waitFor({ state: 'visible' });
    case 'absent':
      return target.waitFor({ state: 'hidden' });
    default: {
      const deadline = Date.now() + 2200;
      let actual;
      do {
        if (action === 'count') actual = await target.count();
        else if ((await target.count()) === 1 && (await target.isVisible())) {
          if (action === 'text') actual = await target.innerText();
          if (action === 'focus') actual = await target.evaluate((el) => el === document.activeElement);
          if (action === 'attr') actual = await target.getAttribute(name);
        } else actual = null;
        if (action === 'text' ? actual?.includes(value) : actual === (action === 'focus' ? true : value))
          return;
        await page.waitForTimeout(40);
      } while (Date.now() < deadline);
      throw Error(
        'Expected ' + JSON.stringify(value ?? true) + ', received ' + JSON.stringify(actual)?.slice(0, 240),
      );
    }
  }
}

export async function replay(browser, filename, spec, options = {}) {
  validate(spec);
  const base = fs.realpathSync(path.dirname(filename));
  function asset(rel) {
    const file = fs.realpathSync(path.resolve(base, rel));
    if (!file.startsWith(base + path.sep)) throw Error('Keep the fixture inside the case directory');
    return fs.readFileSync(file);
  }
  const documentURL = new URL(spec.html, example);
  if (documentURL.origin !== new URL(example).origin) throw Error('Fixture must be local');
  const html = asset(decodeURIComponent(documentURL.pathname.slice(1)));
  const rows = [];
  for (const width of spec.widths) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(3200);
    const errors = [],
      resources = {};
    page.on('pageerror', (err) => errors.push(err.message));
    await page.routeWebSocket('**/*', (socket) => socket.close());
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (!url.startsWith(example)) return route.abort();
      try {
        const rel = decodeURIComponent(new URL(url).pathname.slice(1));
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
        await route.abort();
      }
    });
    let at = -1;
    const row = { width, ok: false, resources, issues: [], review: [] };
    try {
      await page.goto(documentURL.href);
      for (const step of spec.steps) {
        at++;
        await execute(page, step);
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
                  (n) => n.getClientRects().length,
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
        }
      }
      if (errors.length || row.issues.length) throw Error(errors.join(' / ') || 'Layout failed');
      row.ok = true;
    } catch (error) {
      const index = row.issues[0]?.at ?? at;
      row.failed = {
        index,
        step: spec.steps[index],
        actual: error.message.slice(0, 450),
        fix: row.issues.length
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
    schema: 'dsh-ui/audit/1',
    ok: rows.every((r) => r.ok),
    engine: browser.version(),
    scope: 'local-browser-only',
    caseHash: digest(JSON.stringify(spec)),
    htmlHash: digest(html),
    firstFailure: rows.find((r) => !r.ok)?.width ?? null,
    rows,
  };
}

export async function audit(filename, flags = {}) {
  if (!flags.trust)
    throw Error('Review the fixture first. --trust executes its code in a disposable browser context.');
  if (!filename) throw Error('Expected a case.json');
  const spec = JSON.parse(read(filename));
  validate(spec);
  let chromium;
  try {
    ({ chromium } = createRequire(path.resolve('package.json'))('playwright'));
  } catch {
    throw Error(
      'Install playwright as a development dependency in the working directory and install chromium --only-shell.',
    );
  }
  const browser = await chromium.launch();
  try {
    const result = await replay(browser, filename, spec, flags);
    return { ...result, rerun: ['dsh-ui', 'audit', filename, '--trust'] };
  } finally {
    await browser.close();
  }
}
