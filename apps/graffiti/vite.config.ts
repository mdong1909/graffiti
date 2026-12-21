import { createRequire } from 'node:module';
import path from 'node:path';
import { voidReact } from '@void/react/plugin';
import autoprefixer from 'autoprefixer';
import tailwindcss from 'tailwindcss';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { defineConfig, normalizePath } from 'vite-plus';
import { voidPlugin } from 'void';

const require = createRequire(import.meta.url);

const pdfjsDistPath = path.dirname(require.resolve('pdfjs-dist/package.json'));
const cMapsDir = normalizePath(path.join(pdfjsDistPath, 'cmaps'));

export default defineConfig({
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
  resolve: {
    tsconfigPaths: true,
    // VOID-WORKAROUND(react-dedupe): without it a page layout that calls a `@void/react` hook in `vp dev`
    // loads a second copy of React and fails with `Cannot read properties of null (reading 'useContext')`.
    dedupe: ['react', 'react-dom'],
  },
  plugins: [
    voidPlugin(),
    // The React Compiler memoizes components that read `form.watch()`, so react-hook-form updates never re-render them
    // (the envelope editor's "Add Signer" added no row). Re-enable it once the forms stop using `watch`.
    voidReact({ react: { compiler: false } }),
    viteStaticCopy({
      targets: [
        {
          src: cMapsDir,
          dest: 'static',
        },
      ],
    }),
  ],
});
