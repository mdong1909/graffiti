import { testConfig } from '@graffiti/testing/config';
import { defineConfig, mergeConfig } from 'vite-plus';

export default defineConfig(
  mergeConfig(testConfig(), {
    resolve: {
      tsconfigPaths: true,
    },
    test: {
      exclude: ['build/**', '.react-router/**'],
    },
  }),
);
