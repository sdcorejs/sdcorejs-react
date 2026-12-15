import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['projects/**/*.spec.{ts,tsx}', 'showcase/**/*.spec.{ts,tsx}', 'scripts/**/*.spec.mjs'],
    setupFiles: ['./scripts/test-setup.ts'],
    maxWorkers: 2,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['projects/sdcorejs-react/**/*.ts', 'projects/sdcorejs-react/**/*.tsx'],
      exclude: ['**/dist/**', '**/*.spec.*', '**/*.config.ts'],
    },
  },
});
