import type { LogFn } from 'pino';

import { logger } from '../../../utils/logger';
import type { JobRunIO } from './job';

// Job handlers log console-style (`io.logger.info('message', value)`), which pino would
// drop past the first argument, so the remaining arguments are kept under `args`.
const toPino = (log: LogFn) => {
  return (...args: Array<unknown>) => {
    const [message, ...rest] = args;

    if (typeof message === 'string') {
      log({ args: rest }, message);
      return;
    }

    log({ args });
  };
};

export const createJobLogger = (jobId: string): JobRunIO['logger'] => {
  const jobLogger = logger.child({ jobId });

  return {
    debug: toPino(jobLogger.debug.bind(jobLogger)),
    error: toPino(jobLogger.error.bind(jobLogger)),
    info: toPino(jobLogger.info.bind(jobLogger)),
    log: toPino(jobLogger.info.bind(jobLogger)),
    warn: toPino(jobLogger.warn.bind(jobLogger)),
  };
};
