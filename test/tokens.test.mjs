import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokenData = JSON.parse(fs.readFileSync(path.join(ROOT, 'tokens/tokens.json'), 'utf8'));
const tokenCss = fs.readFileSync(path.join(ROOT, 'tokens/dsh-tokens.css'), 'utf8');

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relLum([r, g, b]) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relLum(hexToRgb(fgHex));
  const l2 = relLum(hexToRgb(bgHex));
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

test('all solid contrastPairs pass WCAG AA across Light, Dark, PaperLight, and PaperDark', () => {
  const modes = [
    ['light', 'light'],
    ['dark', 'dark'],
    ['paperLight', 'light'],
    ['paperDark', 'dark'],
  ];

  for (const [primaryKey, baseKey] of modes) {
    for (const pair of tokenData.contrastPairs) {
      const fgTok = tokenData.tokens[pair.fg];
      const bgTok = tokenData.tokens[pair.bg];
      const fgHex = fgTok[primaryKey] || fgTok[baseKey];
      const bgHex = bgTok[primaryKey] || bgTok[baseKey];
      if (!fgHex.startsWith('#') || !bgHex.startsWith('#')) continue;
      const r = contrastRatio(fgHex, bgHex);
      assert.ok(
        r >= pair.minRatio,
        `[${primaryKey}] ${pair.name} (${fgHex} on ${bgHex}) contrast ${r.toFixed(2)} < ${pair.minRatio}`
      );
    }
  }
});

test('dsh-tokens.css bridges every documented --dsw-alias-* host var and supports DSH dark selector', () => {
  assert.ok(tokenCss.includes('body[data-ds-dark-theme]'), 'Must target real DSH host dark selector');
  assert.ok(tokenCss.includes('--dsh-content-font-size'), 'Must follow DSH host content font size');
  assert.ok(tokenCss.includes('--dsh-hairline-width'), 'Must follow DSH host hairline width');
  for (const [k, tok] of Object.entries(tokenData.tokens)) {
    assert.ok(tokenCss.includes(tok.cssVar), `Missing ${tok.cssVar} in dsh-tokens.css`);
    assert.ok(tokenCss.includes(tok.hostVar), `Missing host bridge ${tok.hostVar} for ${k}`);
  }
});

test('no pure #000000 body ink in tokens.json', () => {
  assert.notEqual(tokenData.tokens.ink.light.toLowerCase(), '#000000');
  assert.notEqual(tokenData.tokens.ink.paperLight.toLowerCase(), '#000000');
});
