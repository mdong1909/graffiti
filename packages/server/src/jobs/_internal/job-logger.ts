import { logger } from "@graffiti/shared/utils/logger.ts";

import type { JobRunIO } from "./job.ts";

export const createJobLogger = (jobId: string): JobRunIO["logger"] => {
  const jobLogger = logger.child({ jobId });

  return {
    debug: (...args) => jobLogger.debug(...args),
    error: (...args) => jobLogger.error(...args),
    info: (...args) => jobLogger.info(...args),
    log: (...args) => jobLogger.info(...args),
    warn: (...args) => jobLogger.warn(...args),
  };
};
