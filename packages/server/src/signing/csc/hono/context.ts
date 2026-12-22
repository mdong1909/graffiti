import type { logger } from "@graffiti/shared/utils/logger.ts";

/**
 * CSC subapp Hono context. Mirrors the subset of `apps/graffiti/server/router.ts`
 * `HonoEnv` that CSC handlers actually read. Duplicated (rather than imported
 * from `apps/graffiti/`) to keep the `packages/server` → `apps/graffiti` dep direction
 * unidirectional.
 *
 * Runtime contract: the remix host's middleware sets `logger` on every request
 * before the CSC subapp runs; the CSC subapp does not set it itself.
 */
export type HonoCscEnv = {
  Variables: {
    logger: typeof logger;
  };
};
