import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
// Published /client files are ModuleLoader bundles. Resolve their matching
// npm source entries when mounting the official test bench inside Vitest.
const alias = {};
for (const name of readdirSync('node_modules/@deepseek-ai')) {
  const pkg = '@deepseek-ai/' + name;
  for (const file of ['index.ts', 'index.tsx', '../client.ts']) {
    const entry = resolve('node_modules', pkg, 'src/client', file);
    if (existsSync(entry)) {
      alias[pkg + '/client'] = entry;
      break;
    }
  }
}
for (const name of ['chat', 'conversation']) {
  const pkg = '@deepseek-ai/dsh-client-ui-' + name;
  alias[pkg + '/client'] = resolve('node_modules', pkg, 'src/client/contract/snapshot.ts');
}
export default defineConfig({
  resolve: { alias },
  test: { server: { deps: { inline: [/@deepseek-ai\//] } }, testTimeout: 20000 },
});
