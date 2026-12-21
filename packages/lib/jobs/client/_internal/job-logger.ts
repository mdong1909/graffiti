import { logger } from '../../../utils/logger';
import type { JobRunIO } from './job';

export const createJobLogger = (jobId: string): JobRunIO['logger'] => {
  const jobLogger = logger.child({ jobId });

  return {
    debug: (...args) => jobLogger.debug(...args),
    error: (...args) => jobLogger.error(...args),
    info: (...args) => jobLogger.info(...args),
    log: (...args) => jobLogger.info(...args),
    warn: (...args) => jobLogger.warn(...args),
  };
};
