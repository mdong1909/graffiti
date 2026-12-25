import { browserTestConfig } from "@graffiti/testing/browser-config";
import { copyPlugins, stylePlugins } from "@graffiti/tooling/vite.ts";
import { defineConfig, mergeConfig } from "vite-plus";
import type { Plugin } from "vite-plus";

/**
 * fate's generated client imports the fate server for server rendering. Vite looks for dependencies there too, and
 * finds ones it can't bundle for a browser.
 */
const leaveOutFateServer = (): Plugin => ({
  name: "leave-out-fate-server",
  enforce: "pre",
  resolveId: (source, importer) =>
    source.endsWith("/server/fate/server.ts") && importer?.endsWith("client.generated.ts")
      ? EMPTY_MODULE
      : undefined,
  load: (id) => (id === EMPTY_MODULE ? "export {};" : undefined),
});

const EMPTY_MODULE = "\0left-out-fate-server";

export default defineConfig(
  mergeConfig(browserTestConfig(), {
    plugins: [leaveOutFateServer(), copyPlugins()],
    css: { postcss: { plugins: stylePlugins() } },
    resolve: { tsconfigPaths: true },
    test: {
      setupFiles: ["./src/browser-test-setup.ts"],
      exclude: ["dist/**", ".void/**"],
    },
  }),
);
