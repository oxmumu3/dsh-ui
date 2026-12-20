#!/usr/bin/env node
/**
 * Zero-dependency CLI, journey contract planner & static DSH UI quality gate for @oxmumu3/dsh-ui.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SKIP_DIRS,
  SCAN_EXTS,
  checkSource,
  checkPackageJson,
  validateJourney,
  rewritePrefix,
} from '../lib/static-core.mjs';
import { registry, cmdInit, cmdAdd, cmdTemplate, update } from './source.mjs';
export {
  cmdInit,
  cmdAdd,
  cmdTemplate,
  rewritePrefix,
  checkSource,
  checkPackageJson,
  validateJourney,
  SKIP_DIRS,
  SCAN_EXTS,
};

const BOOLEAN_FLAGS = new Set([
  'dry-run',
  'json',
  'apply',
  'trust',
  'all-screenshots',
  'probes',
  'no-probes',
  'force',
  'version',
]);

function parseFlags(args) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = args[i + 1];
      if (BOOLEAN_FLAGS.has(k) || !next || next.startsWith('--')) {
        flags[k] = true;
      } else {
        flags[k] = next;
        i++;
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function walkFiles(targetPath) {
  const st = fs.statSync(targetPath);
  if (st.isFile()) return { files: [targetPath], jsonFiles: st.isFile() && targetPath.endsWith('.json') ? [targetPath] : [] };
  const files = [];
  const jsonFiles = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) walk(path.join(dir, ent.name));
      } else {
        const ext = path.extname(ent.name).toLowerCase();
        if (SCAN_EXTS.has(ext)) {
          files.push(path.join(dir, ent.name));
        } else if (ent.name === 'package.json' || ent.name === 'journey.json' || ent.name.endsWith('.journey.json')) {
          jsonFiles.push(path.join(dir, ent.name));
        }
      }
    }
  }
  walk(targetPath);
  return { files, jsonFiles };
}

export function runCheck(targetPathRaw = '.') {
  const absTarget = path.resolve(targetPathRaw);
  const { files, jsonFiles } = walkFiles(absTarget);
  const findings = [];

  for (const file of files) {
    const rel = path.relative(absTarget, file) || path.basename(file);
    const normRel = rel.replaceAll('\\', '/');
    const text = fs.readFileSync(file, 'utf8');
    findings.push(...checkSource(normRel, text));
  }

  for (const jFile of jsonFiles) {
    const rel = (path.relative(absTarget, jFile) || path.basename(jFile)).replaceAll('\\', '/');
    const base = path.basename(jFile);
    const raw = fs.readFileSync(jFile, 'utf8');
    if (base === 'package.json') {
      findings.push(...checkPackageJson(raw, rel));
    } else if (base === 'journey.json' || base.endsWith('.journey.json')) {
      findings.push(...validateJourney(raw, rel).findings);
    }
  }

  const totalScanned = files.length + jsonFiles.length;
  return {
    schema: 'dsh-ui/static/1',
    interaction: 'not-tested',
    host: 'not-tested',
    ok: findings.length === 0 && totalScanned > 0,
    target: absTarget,
    filesScanned: files.length,
    totalFindings: findings.length,
    findings,
  };
}

async function main() {
  const {
    positional: [cmd = 'help', ...args],
    flags,
  } = parseFlags(process.argv.slice(2));
  if (flags.version === true || cmd === '--version') return registry.version;
  const [id, dest] = args;
  switch (cmd) {
    case 'list':
      return {
        version: registry.version,
        primitives: registry.primitives.map((p) => p.id),
        journeyPrimitives: registry.primitives.filter((p) => p.layer === 'journey').map((p) => p.id),
        templates: registry.templates.map((t) => t.id),
        tasks: registry.tasks.map((t) => t.id),
      };
    case 'context': {
      if (flags.archetype) {
        const { resolveArchetypeContext } = await import('./journey.mjs');
        return resolveArchetypeContext(flags.archetype, flags.slot, registry);
      }
      const task = registry.tasks.find((t) => t.id === (id || 'inspector'));
      if (!task) {
        const { findArchetype, resolveArchetypeContext } = await import('./journey.mjs');
        if (findArchetype(id)) return resolveArchetypeContext(id, flags.slot, registry);
        throw Error('Unknown task or archetype: ' + id);
      }
      const templates = registry.templates.filter(
        (t) => !flags.slot || [t.slot, t.id].includes(flags.slot),
      );
      if (!templates.length) throw Error('Unknown slot');
      return {
        schema: 'dsh-ui/context/1',
        version: registry.version,
        task,
        templates,
        primitives: registry.primitives.filter((p) => task.primitives.includes(p.id)),
        verify: 'node prepare.mjs && npx --no-install dsh-ui audit case.json --trust',
        workingDirectory: 'Generated template root. Review DESIGN.md and local code first.',
        limits:
          'Browser fixture only. Host activation, permissions and writes require separate verification.',
      };
    }
    case 'journey':
      return (await import('./journey.mjs')).cmdJourney(args, flags);
    case 'init':
      return cmdInit(flags);
    case 'add':
      return cmdAdd(args, flags);
    case 'update':
      return update(flags);
    case 'template':
      return cmdTemplate(id, dest, flags);
    case 'check':
      return runCheck(id || '.');
    case 'audit':
      return (await import('./audit.mjs')).audit(id, flags);
    case 'scan':
      return (await import('./audit.mjs')).scan(id, flags);
    case 'build-docs':
      return (await import('../scripts/build-docs.mjs')).buildDocs();
    case 'help':
    case '--help':
      return [
        'dsh-ui ' + registry.version + ' · DeepSeek Harness',
        'list | context [inspector|reading-triage] [--archetype <id>] [--slot <id>]',
        'journey [--slot <id>] [--commitment <level>] [--archetype <id>] [--out journey.json] [--check <file>]',
        'init [--dir .] [--prefix app] [--flavor react|dom] [--skin native|paper]',
        'add <ids...|journey|all> [--dir .] [--dry-run]',
        'template <id> <outDir> [--prefix app] [--dry-run]',
        'update [--dir .] [--apply]  (preview by default)',
        'check [file|dir]  (static + journey.json + package.json only)',
        'scan <index.html> --trust [--journey journey.json] [--widths 300,320,480,560,1080] [--themes light,dark]',
        'audit <case.json> --trust [--journey journey.json]  (executes local fixture + fault probes in Playwright Chromium)',
      ].join('\n');
    default:
      throw Error('Unknown command ' + cmd);
  }
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await main();
    console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
    if (result.ok === false) process.exitCode = 1;
  } catch (error) {
    console.error(JSON.stringify({ ok: false, error: error.message }));
    process.exitCode = 2;
  }
}
