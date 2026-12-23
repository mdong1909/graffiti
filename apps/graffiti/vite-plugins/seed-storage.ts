import type { Plugin } from "vite-plus";
import { loadEnv } from "vite-plus";

import { uploadSeedStorageObjects } from "../db/seed/storage-objects";

// VOID-WORKAROUND(seed-storage): `void db seed` cannot write to local R2, so without this every seeded document
// opens with no PDF. Remove it once a seed can write to storage.
export const seedStorage = (): Plugin => ({
  name: "seed-storage",
  apply: "serve",
  configureServer: ({ config, httpServer }) => {
    httpServer?.once("listening", () => {
      const address = httpServer.address();

      if (!address || typeof address === "string") {
        return;
      }

      const { AUTH_TRUSTED_KEY: trustedKey } = loadEnv(config.mode, config.root, "AUTH_");

      if (!trustedKey) {
        config.logger.warn(
          "Seeded documents will have no PDF: set AUTH_TRUSTED_KEY in apps/graffiti/.env and restart.",
        );
        return;
      }

      uploadSeedStorageObjects({
        baseUrl: `http://localhost:${address.port}`,
        trustedKey,
      }).catch((error: unknown) => {
        config.logger.error(`Could not upload the seeded files: ${String(error)}`);
      });
    });
  },
});
