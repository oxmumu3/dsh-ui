#!/usr/bin/env node
/**
 * Zero-dependency CLI & static DSH UI quality gate for @oxmumu3/dsh-ui.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registry, cmdInit, cmdAdd, cmdTemplate, update } from './source.mjs';
export { cmdInit, cmdAdd, cmdTemplate, rewritePrefix } from './source.mjs';

function parseFlags(args) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = args[i + 1];
      if (['dry-run', 'json', 'apply', 'trust', 'all-screenshots'].includes(k) || !next || next.startsWith('--')) {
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

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  'output',
  'baselines',
  'test',
  'tests',
  'before-raw',
]);
const SCAN_EXTS = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.css']);

function walkFiles(targetPath) {
  const st = fs.statSync(targetPath);
  if (st.isFile()) return [targetPath];
  const out = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) walk(path.join(dir, ent.name));
      } else if (SCAN_EXTS.has(path.extname(ent.name).toLowerCase())) {
        out.push(path.join(dir, ent.name));
      }
    }
  }
  walk(targetPath);
  return out;
}

const RAW_HEX_RE = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;

export function runCheck(targetPathRaw = '.') {
  const absTarget = path.resolve(targetPathRaw);
  const files = walkFiles(absTarget);
  const findings = [];

  for (const file of files) {
    const rel = path.relative(absTarget, file) || path.basename(file);
    const normRel = rel.replaceAll('\\', '/');
    const isTokenFile =
      /tokens\.css$|dsh-tokens\.css$|v8-tokens\.js$|ThemeTokens\.swift$|Palette\.kt$/i.test(normRel);
    const isLinterSelf =
      /bin\/dsh-ui\.mjs$|scripts\/(?:verify-playground|render-ab-proof)\.mjs$|build-docs\.mjs$/.test(
        normRel,
      );
    if (isLinterSelf) continue;

    const text = fs.readFileSync(file, 'utf8');

    const lines = text.split(/\r?\n/);

    lines.forEach((rawLine, idx) => {
      const lineNo = idx + 1;
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*'))
        return;

      // 1. Forbidden private host UI imports (allow explicit SettingsForm host vault opt-in only, never Modal)
      if (
        /require\(['"]@deepseek-ai\/dsh-client-ui-(?:primitives|layout|action-cards|sidebar|chat)/i.test(
          rawLine,
        ) ||
        /from\s+['"]@deepseek-ai\/dsh-client-ui-(?:primitives|layout|action-cards|sidebar|chat)/i.test(
          rawLine,
        )
      ) {
        const allowHostVault =
          /\/\*\s*dsh-ui-allow:\s*host-settings-vault\s*\*\//.test(rawLine) &&
          /\bSettingsForm\b/.test(rawLine) &&
          !/\bModal\b/.test(rawLine);
        if (!allowHostVault) {
          findings.push({
            ruleId: 'DSH-FORBIDDEN-HOST-UI',
            severity: 'high',
            file: normRel,
            line: lineNo,
            message:
              'Direct import of private @deepseek-ai/dsh-client-ui-* package can crash slots on host upgrades.',
          });
        }
      }

      // 2. Raw hex outside token files (ignore CSS var(--token, #hex) fallbacks and CSS custom property declarations)
      if (!isTokenFile && !normRel.startsWith('registry/') && /\.(css|js|jsx|ts|tsx)$/.test(normRel)) {
        const isTokenDecl = /^\s*['"`]?\s*--[a-zA-Z0-9_-]+\s*:/.test(rawLine);
        const cleaned = rawLine
          .replace(/var\(\s*--[a-zA-Z0-9_-]+\s*,\s*#[0-9a-fA-F]{3,8}\s*\)/g, '')
          .replace(/https?:\/\/[^\s'"]+/g, '');
        if (!isTokenDecl && !/fill\s*[:=]\s*['"]#(?:111827|ffffff|000000)['"]/i.test(cleaned)) {
          const m = cleaned.match(RAW_HEX_RE);
          if (
            m &&
            (/\b(color|background|border|fill|stroke)\b/i.test(cleaned) || normRel.endsWith('.css'))
          ) {
            findings.push({
              ruleId: 'DSH-RAW-HEX',
              severity: 'medium',
              file: normRel,
              line: lineNo,
              message: `Raw hex "${m[0]}" outside token file breaks DSH Light/Dark parity. Use --dsw-alias-* or --dui-*.`,
            });
          }
        }
      }

      // 3. @media width queries in plugin CSS (breaks DSH split panes)
      if (/@media\s*(?:only\s+screen\s+and\s+)?\(\s*(?:max|min)-width\s*:/i.test(rawLine)) {
        findings.push({
          ruleId: 'DSH-MEDIA-SPLIT-RISK',
          severity: 'medium',
          file: normRel,
          line: lineNo,
          message:
            '@media viewport width query misbehaves inside DSH split panes; use @container inline-size instead.',
        });
      }

      // 4. transition: all
      if (/transition\s*:\s*all\b|transition-all\b/i.test(rawLine)) {
        findings.push({
          ruleId: 'DSH-TRANSITION-ALL',
          severity: 'low',
          file: normRel,
          line: lineNo,
          message: 'Avoid "transition: all"; animate explicit CSS properties.',
        });
      }

      // 5. DSH 0.2.3+ squircle pill/circle trap (border-radius: 50%/999px without corner-shape: round)
      if (/border-radius\s*:\s*(?:50%|999(?:9)?px)/i.test(rawLine)) {
        const windowLines = lines.slice(Math.max(0, idx - 2), Math.min(lines.length, idx + 4)).join('\n');
        if (!/corner-shape\s*:\s*round/i.test(windowLines)) {
          findings.push({
            ruleId: 'DSH-SQUIRCLE-PILL-GUARD',
            severity: 'medium',
            file: normRel,
            line: lineNo,
            message:
              'Circular/pill border-radius in DSH 0.2.3+ turns into a squircle unless paired with "corner-shape: round;".',
          });
        }
      }

      // 6. <iframe page embedding
      if (/<iframe\b|h\(\s*['"]iframe['"]|createElement\(\s*['"]iframe['"]/i.test(rawLine)) {
        findings.push({
          ruleId: 'DSH-NO-IFRAME',
          severity: 'high',
          file: normRel,
          line: lineNo,
          message:
            'Do not embed plugin pages in <iframe>; register native slot React components for host tokens & theme parity.',
        });
      }

      // 7. Decorative slop markers
      const isCssEyebrowSelector =
        normRel.endsWith('.css') && /(?:^|[\s,{>+~])\.(eyebrow|kicker)\b/.test(rawLine);
      const isClassEyebrowAttr =
        /\bclass(?:Name)?\s*[:=]\s*['"`](?:[^'"`]*\s)?(eyebrow|kicker)(?=\s|['"`])/.test(rawLine);
      if (
        isCssEyebrowSelector ||
        isClassEyebrowAttr ||
        /text-transform\s*:\s*uppercase.*letter-spacing|>\s*LIVE\s*</i.test(rawLine)
      ) {
        findings.push({
          ruleId: 'DSH-DECORATIVE-SLOP',
          severity: 'low',
          file: normRel,
          line: lineNo,
          message: 'Decorative eyebrow kicker, ALL-CAPS micro-label, or fake LIVE badge detected.',
        });
      }
    });
  }

  return {
    schema: 'dsh-ui/static/1',
    interaction: 'not-tested',
    ok: findings.length === 0 && files.length > 0,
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
  if (flags.version === true) return registry.version;
  const [id, dest] = args;
  switch (cmd) {
    case 'list':
      return {
        version: registry.version,
        primitives: registry.primitives.map((p) => p.id),
        templates: registry.templates.map((t) => t.id),
        tasks: registry.tasks.map((t) => t.id),
      };
    case 'context': {
      const task = registry.tasks.find((t) => t.id === (id || 'inspector'));
      if (!task) throw Error('Unknown task');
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
        'list | context [inspector] [--slot <id>]',
        'init [--dir .] [--prefix app] [--flavor react|dom] [--skin native|paper]',
        'add <ids...|all> [--dir .] [--dry-run]',
        'template <id> <outDir> [--prefix app] [--dry-run]',
        'update [--dir .] [--apply]  (preview by default)',
        'check [file|dir]  (static only)',
        'scan <index.html> --trust [--widths 300,320,480,560,1080] [--themes light,dark]',
        'audit <case.json> --trust  (executes local fixture in Playwright Chromium)',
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
