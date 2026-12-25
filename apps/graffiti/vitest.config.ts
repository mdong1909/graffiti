import { testConfig } from "@graffiti/testing/config";
import { fate } from "react-fate/vite";
import { defineConfig, mergeConfig } from "vite-plus";

export default defineConfig(
  mergeConfig(testConfig(), {
    // A page's loader reads through the client this generates.
    plugins: [
      fate({
        module: "./src/server/fate/server.ts",
        transport: "void",
        tsconfigFile: false,
      }),
    ],
    resolve: {
      tsconfigPaths: true,
    },
    test: {
      globalSetup: ["./db/testing/test-db-snapshot.ts"],
      exclude: ["dist/**", ".void/**"],
      server: {
        deps: {
          inline: [/void-fate/, /react-fate/, /@nkzw\/fate/],
        },
      },
    },
  }),
);
