import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SKIP_DIRS,
  SCAN_EXTS,
  rewritePrefix,
  checkSource,
  checkPackageJson,
  validateJourney,
} from '../lib/static-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('static-core is 100% zero-fs / zero-child-process pure ESM for Finder Creator Mode', () => {
  const src = fs.readFileSync(path.join(ROOT, 'lib/static-core.mjs'), 'utf8');
  assert.doesNotMatch(
    src,
    /\b(?:node:fs|fs\/promises|['"]fs['"]|child_process|playwright)\b/,
    'lib/static-core.mjs must stay pure in-memory with zero fs or browser imports',
  );
  assert.ok(SKIP_DIRS instanceof Set && SKIP_DIRS.has('node_modules'));
  assert.ok(SCAN_EXTS instanceof Set && SCAN_EXTS.has('.jsx') && SCAN_EXTS.has('.css'));

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.exports['./static-core'], './lib/static-core.mjs');
});

test('static-core checkSource, checkPackageJson, and validateJourney run purely in memory with fix guidance', () => {
  const badView = [
    'const themeMod = require(',
    "  '@deepseek-ai/dsh-client-ui-theme'",
    ');',
    "const settingsMod = require('@deepseek-ai/dsh-client-ui-settings');",
    'const saved = window.localStorage.getItem("draft");',
    'const boxStyle = { background: "rgba(12, 34, 56, 0.5)", color: "#11223344" };',
  ].join('\n');

  const findings = checkSource('src/views/my-panel-view.jsx', badView);
  const rules = new Set(findings.map((f) => f.ruleId));
  assert.ok(rules.has('DSH-FORBIDDEN-HOST-UI'), 'Must catch multiline & -theme/-settings private host UI imports');
  assert.ok(rules.has('DSH-RAW-LOCALSTORAGE'), 'Must flag raw window.localStorage in view files');
  assert.ok(rules.has('DSH-RAW-HEX'), 'Must flag 8-digit hex and raw rgba() colors');
  for (const item of findings) {
    assert.equal(typeof item.fix, 'string');
    assert.ok(item.fix.length > 8, `Missing actionable fix string for ${item.ruleId}`);
  }

  // Non-view model/adapter files are not flagged for DSH-RAW-LOCALSTORAGE
  const modelFindings = checkSource('src/model.js', 'const v = localStorage.getItem("k");');
  assert.equal(
    modelFindings.some((f) => f.ruleId === 'DSH-RAW-LOCALSTORAGE'),
    false,
  );

  // checkPackageJson catches bundled React in dependencies while allowing peerDependencies/devDependencies
  const badPkg = checkPackageJson({
    name: '@example/bad-plugin',
    dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' },
  });
  assert.equal(badPkg.length, 2);
  assert.ok(badPkg.every((f) => f.ruleId === 'DSH-BUNDLED-REACT' && typeof f.fix === 'string'));

  const goodPkg = checkPackageJson({
    name: '@example/good-plugin',
    peerDependencies: { react: '^19.0.0' },
    devDependencies: { react: '19.3.1', 'react-dom': '19.3.1' },
  });
  assert.deepEqual(goodPkg, []);

  // validateJourney accepts tasks/reading-triage/journey.json and rejects anti-subtraction violations
  const triageJourney = fs.readFileSync(path.join(ROOT, 'tasks/reading-triage/journey.json'), 'utf8');
  const valid = validateJourney(triageJourney, 'tasks/reading-triage/journey.json');
  assert.equal(valid.ok, true, JSON.stringify(valid.findings));

  const badReversibleModal = validateJourney({
    schema: 'dsh-ui/journey/1',
    slot: 'sidebar.right.pane.tab',
    commitment: 'local-reversible',
    firstOpen: 'blank',
    inheritedContext: ['host.theme'],
    inputs: [],
    dialogs: [{ reason: 'irreversible-consequence' }],
    claims: [{ match: '已读', authority: 'in-memory' }],
  });
  assert.equal(badReversibleModal.ok, false);
  const journeyRules = new Set(badReversibleModal.findings.map((f) => f.ruleId));
  assert.ok(journeyRules.has('DSH-COLD-START-WALL'));
  assert.ok(journeyRules.has('DSH-CONFIRM-ON-REVERSIBLE'));
  assert.ok(journeyRules.has('DSH-JOURNEY-CLAIMS'));
});

test('registry.json layer="journey" and slotDefaults remain drop-in compatible with Finder Creator Mode uiPlan', () => {
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'registry.json'), 'utf8'));
  assert.equal(registry.version, '2.7.0');
  assert.ok(registry.slotDefaults && typeof registry.slotDefaults === 'object');
  for (const slot of ['main', 'sidebar.right.pane.tab', 'actionCards', 'settings.section']) {
    const slotCfg = registry.slotDefaults[slot];
    assert.ok(slotCfg && typeof slotCfg === 'object', `Missing slotDefaults[${slot}]`);
    assert.ok(
      Array.isArray(slotCfg.primitives) && slotCfg.primitives.length > 0,
      `Missing slotDefaults[${slot}].primitives`,
    );
    assert.ok(
      Array.isArray(slotCfg.journeyPrimitives) && slotCfg.journeyPrimitives.length > 0,
      `Missing slotDefaults[${slot}].journeyPrimitives`,
    );
  }

  const byId = new Map(registry.primitives.map((p) => [p.id, p]));
  const journeyIds = [
    'revision-controller',
    'transaction-gate',
    'collection-focus',
    'draft-store',
    'session-handoff',
  ];
  for (const id of journeyIds) {
    const spec = byId.get(id);
    assert.ok(spec, `Expected journey primitive ${id} in registry.primitives`);
    assert.equal(spec.layer, 'journey');
    assert.ok(fs.existsSync(path.join(ROOT, spec.reactFile)), `Missing ${spec.reactFile}`);
    assert.ok(fs.existsSync(path.join(ROOT, spec.domFile)), `Missing ${spec.domFile}`);
  }

  // Exact simulation of Finder 0.17.6 src/creator-ui.js uiPlan dependency traversal
  for (const flavor of ['react', 'dom']) {
    const rightSlot = registry.slotDefaults['sidebar.right.pane.tab'];
    const requested = [...rightSlot.primitives, ...rightSlot.journeyPrimitives, ...journeyIds];
    const ids = new Set();
    const visit = (id) => {
      if (ids.has(id)) return;
      const entry = byId.get(id);
      assert.ok(entry, `Unknown primitive ${id}`);
      for (const dep of entry.dependencies[flavor]) visit(dep);
      ids.add(id);
    };
    requested.forEach(visit);
    for (const id of ids) {
      const entry = byId.get(id);
      const relFile = flavor === 'react' ? entry.reactFile : entry.domFile;
      const body = fs.readFileSync(path.join(ROOT, relFile), 'utf8');
      const rewritten = rewritePrefix(body, 'pf-test');
      assert.equal(/\bdui-/.test(rewritten), false, `Leftover dui- prefix in ${relFile}`);
    }
  }
});
