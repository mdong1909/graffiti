import { testConfig } from "@graffiti/testing/config";
import { copyPlugins, stylePlugins } from "@graffiti/tooling/vite.ts";
import { defineConfig, mergeConfig } from "vite-plus";

export default defineConfig(
  mergeConfig(testConfig(), {
    plugins: copyPlugins(),
    // The base tsconfig keeps JSX as it is, so it's compiled here.
    oxc: { jsx: { runtime: "automatic" } },
    css: { postcss: { plugins: stylePlugins() } },
    // Vitest drops stylesheets by default; these are kept so a test can read a component's computed layout.
    test: { css: { include: [/\/packages\/ui\/src\/.+\.module\.css$/] } },
  }),
);
