import { testConfig } from '@graffiti/testing/config';
import { defineConfig, mergeConfig } from 'vite-plus';

// Only the raster tests run under Vitest. Everything in `e2e/` is a Playwright spec.
export default defineConfig(
  mergeConfig(testConfig(), {
    test: {
      include: ['raster/**/*.test.ts'],
    },
  }),
);
