import { testConfig } from "@graffiti/testing/config";
import { defineConfig, mergeConfig } from "vite-plus";

export default defineConfig(
  mergeConfig(testConfig(), {
    resolve: {
      tsconfigPaths: true,
    },
    test: {
      globalSetup: ["./db/testing/test-db-snapshot.ts"],
      exclude: ["dist/**", ".void/**"],
    },
  }),
);
