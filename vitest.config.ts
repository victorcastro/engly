import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    env: { CLAUDE_CONFIG_DIR: '', CODEX_HOME: '', XDG_CONFIG_HOME: '' },
    coverage: {
      include: ['src/**/*.ts', 'scripts/**/*.mjs', 'evals/checks.mjs'],
      thresholds: {
        'src/core/block.ts': { 100: true },
        'src/core/size.ts': { 100: true },
      },
    },
  },
});
