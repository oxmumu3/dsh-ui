#!/usr/bin/env node
/**
 * Zero-dependency CLI & static DSH UI quality gate for @oxmumu3/dsh-ui.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRIMITIVES, TEMPLATES, buildDocs } from '../scripts/build-docs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function validatePrefix(prefix) {
  if (!/^[a-z][a-z0-9-]{0,20}$/.test(prefix)) {
    throw new Error(`Invalid prefix "${prefix}". Use lowercase letters, digits, or hyphens (start with a-z, max 21 chars).`);
  }
  return prefix;
}

export function rewritePrefix(content, prefix) {
  if (!prefix || prefix === 'dui') return content;
  return content
    .replaceAll('--dui-', `--${prefix}-`)
    .replaceAll('data-dui-', `data-${prefix}-`)
    .replaceAll('dui-', `${prefix}-`)
    .replaceAll('duidummy', 'duidummy');
}

export function copyWithPrefix(srcFile, destFile, prefix) {
  fs.mkdirSync(path.dirname(destFile), { recursive: true });
  const raw = fs.readFileSync(srcFile, 'utf8');
  fs.writeFileSync(destFile, rewritePrefix(raw, prefix), 'utf8');
}

function parseFlags(args) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith('--')) {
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

export function cmdInit(flags) {
  const prefix = validatePrefix(String(flags.prefix || 'dui'));
  const flavor = String(flags.flavor || 'react');
  const dir = path.resolve(String(flags.dir || '.'));
  const uiDir = path.join(dir, 'src-ui');
  fs.mkdirSync(uiDir, { recursive: true });

  copyWithPrefix(path.join(ROOT, 'tokens/dsh-tokens.css'), path.join(uiDir, `${prefix}-tokens.css`), prefix);
  copyWithPrefix(path.join(ROOT, 'styles/dsh-ui.css'), path.join(uiDir, `${prefix}-ui.css`), prefix);

  const cfg = {
    schema: 'dsh-ui/1.0',
    prefix,
    flavor,
    skin: String(flags.skin || 'native'),
    uiDir: 'src-ui',
  };
  fs.writeFileSync(path.join(dir, 'dsh-ui.config.json'), JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  return { ok: true, dir, uiDir, prefix, flavor, files: [`${prefix}-tokens.css`, `${prefix}-ui.css`, 'dsh-ui.config.json'] };
}

export function cmdAdd(names, flags) {
  const prefix = validatePrefix(String(flags.prefix || 'dui'));
  const flavor = String(flags.flavor || 'react');
  if (flavor !== 'react' && flavor !== 'dom') {
    throw new Error(`Unsupported flavor "${flavor}". Use "react" or "dom".`);
  }
  const dir = path.resolve(String(flags.dir || '.'));
  const uiDir = path.join(dir, 'src-ui');
  fs.mkdirSync(uiDir, { recursive: true });

  const wanted = names.includes('all') ? PRIMITIVES.map((p) => p.id) : names;
  if (!wanted.length) throw new Error('Specify component ids or "all". Run "dsh-ui list" to see ids.');

  const copied = [];
  if (flavor === 'dom') {
    copyWithPrefix(path.join(ROOT, 'registry/dom/_dom.js'), path.join(uiDir, '_dom.js'), prefix);
    copied.push('_dom.js');
  }
  for (const id of wanted) {
    const spec = PRIMITIVES.find((p) => p.id === id);
    if (!spec) throw new Error(`Unknown primitive "${id}". Run "dsh-ui list".`);
    copyWithPrefix(path.join(ROOT, `registry/${flavor}/${id}.js`), path.join(uiDir, `${id}.js`), prefix);
    copied.push(`${id}.js`);
  }
  return { ok: true, flavor, prefix, uiDir, copied };
}

export function cmdTemplate(name, outDirRaw, flags) {
  const spec = TEMPLATES.find((t) => t.id === name);
  if (!spec) throw new Error(`Unknown template "${name}". Available: ${TEMPLATES.map((t) => t.id).join(', ')}`);
  if (!outDirRaw) throw new Error('Specify output directory: dsh-ui template <name> <outDir>');
  const prefix = validatePrefix(String(flags.prefix || 'dui'));
  const outDir = path.resolve(outDirRaw);
  const srcDir = path.join(ROOT, 'templates', name);

  function walkCopy(curSrc, curDest) {
    fs.mkdirSync(curDest, { recursive: true });
    for (const ent of fs.readdirSync(curSrc, { withFileTypes: true })) {
      const s = path.join(curSrc, ent.name);
      const d = path.join(curDest, ent.name);
      if (ent.isDirectory()) walkCopy(s, d);
      else copyWithPrefix(s, d, prefix);
    }
  }
  walkCopy(srcDir, outDir);

  // Also bundle local tokens & styles so the generated template works standalone
  const stylesDir = path.join(outDir, 'tokens');
  fs.mkdirSync(stylesDir, { recursive: true });
  copyWithPrefix(path.join(ROOT, 'tokens/dsh-tokens.css'), path.join(stylesDir, 'dsh-tokens.css'), prefix);
  copyWithPrefix(path.join(ROOT, 'styles/dsh-ui.css'), path.join(stylesDir, 'dsh-ui.css'), prefix);
  return { ok: true, template: name, prefix, outDir };
}

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', 'output', 'baselines', 'test', 'tests', 'before-raw']);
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
  const fullTextByFile = new Map();

  for (const file of files) {
    const rel = path.relative(absTarget, file) || path.basename(file);
    const normRel = rel.replaceAll('\\', '/');
    const isTokenFile = /tokens\.css$|dsh-tokens\.css$|v8-tokens\.js$|ThemeTokens\.swift$|Palette\.kt$/i.test(normRel);
    const isLinterSelf = /bin\/dsh-ui\.mjs$|scripts\/(?:verify-playground|render-ab-proof)\.mjs$|build-docs\.mjs$/.test(normRel);
    if (isLinterSelf) continue;

    const text = fs.readFileSync(file, 'utf8');
    fullTextByFile.set(normRel, text);
    const lines = text.split(/\r?\n/);

    lines.forEach((rawLine, idx) => {
      const lineNo = idx + 1;
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;

      // 1. Forbidden private host UI imports (allow explicit SettingsForm host vault opt-in only, never Modal)
      if (/require\(['"]@deepseek-ai\/dsh-client-ui-(?:primitives|layout|action-cards|sidebar|chat)/i.test(rawLine) ||
          /from\s+['"]@deepseek-ai\/dsh-client-ui-(?:primitives|layout|action-cards|sidebar|chat)/i.test(rawLine)) {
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
            message: 'Direct import of private @deepseek-ai/dsh-client-ui-* package can crash slots on host upgrades.',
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
          if (m && (/\b(color|background|border|fill|stroke)\b/i.test(cleaned) || normRel.endsWith('.css'))) {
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
          message: '@media viewport width query misbehaves inside DSH split panes; use @container inline-size instead.',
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
            message: 'Circular/pill border-radius in DSH 0.2.3+ turns into a squircle unless paired with "corner-shape: round;".',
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
          message: 'Do not embed plugin pages in <iframe>; register native slot React components for host tokens & theme parity.',
        });
      }

      // 7. Decorative slop markers
      const isCssEyebrowSelector = normRel.endsWith('.css') && /(?:^|[\s,{>+~])\.(eyebrow|kicker)\b/.test(rawLine);
      const isClassEyebrowAttr = /\bclass(?:Name)?\s*[:=]\s*['"`](?:[^'"`]*\s)?(eyebrow|kicker)(?=\s|['"`])/.test(rawLine);
      if (isCssEyebrowSelector || isClassEyebrowAttr || /text-transform\s*:\s*uppercase.*letter-spacing|>\s*LIVE\s*</i.test(rawLine)) {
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
    ok: findings.length === 0,
    target: absTarget,
    filesScanned: files.length,
    totalFindings: findings.length,
    findings,
  };
}

function main() {
  const { positional, flags } = parseFlags(process.argv.slice(2));
  const cmd = positional[0] || 'help';

  if (cmd === 'list') {
    console.log(JSON.stringify({ primitives: PRIMITIVES.map((p) => p.id), templates: TEMPLATES.map((t) => t.id) }, null, 2));
  } else if (cmd === 'init') {
    console.log(JSON.stringify(cmdInit(flags), null, 2));
  } else if (cmd === 'add') {
    console.log(JSON.stringify(cmdAdd(positional.slice(1), flags), null, 2));
  } else if (cmd === 'template') {
    console.log(JSON.stringify(cmdTemplate(positional[1], positional[2], flags), null, 2));
  } else if (cmd === 'check') {
    const res = runCheck(positional[1] || '.');
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
  } else if (cmd === 'build-docs') {
    console.log(JSON.stringify(buildDocs({ write: true }), null, 2));
  } else {
    console.log([
      'dsh-ui v1.0.1 — DeepSeek Harness Plugin Design System CLI',
      '',
      'Commands:',
      '  dsh-ui list',
      '  dsh-ui init [--prefix myp] [--flavor react|dom] [--skin native|paper] [--dir .]',
      '  dsh-ui add <id...|all> [--prefix myp] [--flavor react|dom] [--dir .]',
      '  dsh-ui template <main-workbench|rightbar-inspector|action-card|settings-section> <outDir> [--prefix myp]',
      '  dsh-ui check [dir] [--json]',
      '  dsh-ui build-docs',
    ].join('\n'));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
