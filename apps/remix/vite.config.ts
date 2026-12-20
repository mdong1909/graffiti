import { createRequire } from 'node:module';
import path from 'node:path';
import { defaultOptions as devServerDefaults } from '@hono/vite-dev-server';
import { lingui } from '@lingui/vite-plugin';
import { reactRouter } from '@react-router/dev/vite';
import autoprefixer from 'autoprefixer';
import serverAdapter from 'hono-react-router-adapter/vite';
import type { AppLoadContext } from 'react-router';
import tailwindcss from 'tailwindcss';
import macrosPlugin from 'vite-plugin-babel-macros';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { defineConfig, lazyPlugins, normalizePath } from 'vite-plus';
import tsconfigPaths from 'vite-tsconfig-paths';

const require = createRequire(import.meta.url);

const pdfjsDistPath = path.dirname(require.resolve('pdfjs-dist/package.json'));
const cMapsDir = normalizePath(path.join(pdfjsDistPath, 'cmaps'));

// The generated client lives in a `.prisma` sibling of `@prisma/client`, which pnpm keeps inside its store, not root node_modules.
const prismaClientDir = path.join(path.dirname(require.resolve('@prisma/client/package.json')), '../../.prisma/client');

/**
 * Note: We load the env variables externally so we can have runtime enviroment variables
 * for docker.
 *
 * Do not configure any envs here.
 */
export default defineConfig({
  // No trailing slash: the React Router dev server requires its `basename` to
  // start with this raw value (see react-router.config.ts). Vite normalizes
  // and joins asset URLs correctly either way.
  base: process.env.NEXT_PUBLIC_BASE_PATH ? process.env.NEXT_PUBLIC_BASE_PATH.replace(/\/$/, '') : '/',
  css: {
    postcss: {
      plugins: [tailwindcss, autoprefixer],
    },
    // Tailwind's content scan emits rules from template literals and typos that are not valid CSS.
    // Browsers silently drop them; Lightning CSS (Vite 8's minifier) fails the build unless told to drop them too.
    lightningcss: {
      errorRecovery: true,
    },
  },
  server: {
    port: Number.parseInt(process.env.PORT || '3000', 10),
    strictPort: true,
  },
  plugins: lazyPlugins(async () => [
    viteStaticCopy({
      targets: [
        {
          src: cMapsDir,
          dest: 'static',
        },
      ],
    }),
    reactRouter(),
    macrosPlugin(),
    lingui(),
    tsconfigPaths(),
    serverAdapter({
      entry: 'server/router.ts',
      getLoadContext: async () => {
        const { getLoadContext } = await import('./server/load-context');
        // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- With middleware on, React Router passes a RouterContextProvider where the adapter's types still expect AppLoadContext.
        return getLoadContext() as unknown as AppLoadContext;
      },
      exclude: [
        // Spread the defaults but replace the /.css$/ rule so that Bull
        // Board's static CSS at /api/jobs/board/static/** passes through to Hono.
        ...devServerDefaults.exclude.map((pattern) =>
          pattern instanceof RegExp && pattern.source === String.raw`.*\.css$`
            ? /^(?!\/api\/jobs\/board\/).*\.css$/
            : pattern,
        ),
        '/assets/**',
        '/src/app/**',
        /\?(?:inline|url|no-inline|raw|import(?:&(?:inline|url|no-inline|raw)?)?)$/,
      ],
    }),
  ]),
  ssr: {
    noExternal: ['react-dropzone', 'plausible-tracker'],
    external: [
      '@napi-rs/canvas',
      '@node-rs/bcrypt',
      '@prisma/client',
      '@documenso/tailwind-config',
      'playwright',
      'playwright-core',
      '@playwright/browser-chromium',
      'pdfjs-dist',
      '@google-cloud/kms',
      '@google-cloud/secret-manager',
    ],
  },
  optimizeDeps: {
    // Setting entries drops Vite's default node_modules ignore, and pnpm links sibling workspace packages
    // inside each package's node_modules, so without the exclusion the scan recurses through them.
    entries: [
      './app/**/*',
      '../../packages/ui/**/*',
      '../../packages/lib/**/*',
      '!**/node_modules/**',
      '!../../packages/*/node_modules/**',
    ],
    include: ['prop-types', 'file-selector', 'attr-accept'],
    exclude: [
      'node_modules',
      '@napi-rs/canvas',
      '@node-rs/bcrypt',
      'sharp',
      'playwright',
      'playwright-core',
      '@playwright/browser-chromium',
      'lightningcss',
      'fsevents',
    ],
  },
  resolve: {
    alias: {
      https: 'node:https',
      '.prisma/client/default': path.join(prismaClientDir, 'default.js'),
      '.prisma/client/index-browser': path.join(prismaClientDir, 'index-browser.js'),
      canvas: path.resolve(__dirname, './app/types/empty-module.ts'),
    },
  },
  /**
   * Note: Re run rollup again to build the server afterwards.
   *
   * See rollup.config.mjs which is used for that.
   */
  build: {
    rollupOptions: {
      external: [
        '@napi-rs/canvas',
        '@node-rs/bcrypt',
        '@aws-sdk/cloudfront-signer',
        '@google-cloud/kms',
        '@google-cloud/secret-manager',
        'nodemailer',
        /playwright/,
        '@playwright/browser-chromium',
        '@documenso/skia-canvas',
      ],
    },
  },
});
