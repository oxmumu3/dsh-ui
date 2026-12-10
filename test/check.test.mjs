import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCheck } from '../bin/dsh-ui.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('dsh-ui check reports 0 findings on dsh-ui own source & templates', () => {
  const res = runCheck(ROOT);
  assert.equal(res.totalFindings, 0, JSON.stringify(res.findings, null, 2));
});

test('dsh-ui check catches all 7 forbidden DSH plugin UI anti-patterns', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-check-'));
  try {
    fs.writeFileSync(
      path.join(tmp, 'bad-client.js'),
      [
        "const P = require('@deepseek-ai/dsh-client-ui-primitives');",
        "const card = '<iframe src=\"/evil\"></iframe>';",
        "const sty = { color: '#ff00ff' };",
      ].join('\n')
    );
    fs.writeFileSync(
      path.join(tmp, 'bad.css'),
      [
        '@media (max-width: 600px) { .card { width: 100%; } }',
        '.btn { transition: all 0.2s ease; border-radius: 50%; color: #123456; }',
        '.eyebrow { text-transform: uppercase; letter-spacing: 0.1em; }',
      ].join('\n')
    );
    fs.writeFileSync(
      path.join(tmp, 'good-fallback.css'),
      [
        '.safe { color: var(--dsw-alias-label-primary, #111111); }',
        '.pill { border-radius: 999px; corner-shape: round; }',
      ].join('\n')
    );

    const res = runCheck(tmp);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    for (const expected of [
      'DSH-FORBIDDEN-HOST-UI',
      'DSH-NO-IFRAME',
      'DSH-RAW-HEX',
      'DSH-MEDIA-SPLIT-RISK',
      'DSH-TRANSITION-ALL',
      'DSH-SQUIRCLE-PILL-GUARD',
      'DSH-DECORATIVE-SLOP',
    ]) {
      assert.ok(ids.has(expected), `Expected rule ${expected} to trigger, got: ${[...ids].join(', ')}`);
    }

    const goodHits = res.findings.filter((f) => f.file === 'good-fallback.css');
    assert.equal(goodHits.length, 0, `Expected 0 hits on good-fallback.css, got: ${JSON.stringify(goodHits)}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('dsh-ui check avoids JS property false positives and honors SettingsForm vault opt-in while blocking Modal', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ui-precision-'));
  try {
    fs.writeFileSync(
      path.join(tmp, 'clean.jsx'),
      [
        "const { SettingsForm } = require('@deepseek-ai/dsh-client-ui-primitives'); /* dsh-ui-allow: host-settings-vault */",
        'const label = item.kicker || liveInsight.eyebrow;',
        'const cls = <span className="muse-pair-eyebrow">{label}</span>;',
      ].join('\n')
    );
    fs.writeFileSync(
      path.join(tmp, 'modal-sneak.jsx'),
      [
        "const { Modal, SettingsForm } = require('@deepseek-ai/dsh-client-ui-primitives'); /* dsh-ui-allow: host-settings-vault */",
        'const badClass = <span className="eyebrow">INTRODUCING</span>;',
      ].join('\n')
    );

    const res = runCheck(tmp);
    const cleanHits = res.findings.filter((f) => f.file === 'clean.jsx');
    assert.equal(cleanHits.length, 0, `Expected 0 hits on clean.jsx, got: ${JSON.stringify(cleanHits)}`);

    const sneakRules = new Set(res.findings.filter((f) => f.file === 'modal-sneak.jsx').map((f) => f.ruleId));
    assert.ok(sneakRules.has('DSH-FORBIDDEN-HOST-UI'), 'Modal must stay blocked even with vault opt-in comment');
    assert.ok(sneakRules.has('DSH-DECORATIVE-SLOP'), 'JSX className="eyebrow" must still trigger DSH-DECORATIVE-SLOP');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
