import { browserTestConfig } from "@graffiti/testing/browser-config";
import { copyPlugins, stylePlugins } from "@graffiti/tooling/vite.ts";
import { defineConfig, mergeConfig } from "vite-plus";

export default defineConfig(
  mergeConfig(browserTestConfig(), {
    plugins: copyPlugins(),
    css: { postcss: { plugins: stylePlugins() } },
    resolve: { tsconfigPaths: true },
    test: {
      setupFiles: ["./src/browser-test-setup.ts"],
      exclude: ["dist/**", ".void/**"],
    },
  }),
);
