import { env } from './env';
import { logger } from './logger';

/**
 * Which areas to debug, keyed by context.
 */
const debugging: Record<string, boolean> = {
  auth: env('NEXT_DEBUG_AUTH') === 'true',
  job: env('NEXT_DEBUG_JOB') === 'true',
  middleware: env('NEXT_DEBUG_MIDDLEWARE') === 'true',
};

export const appLog = (context: string, message: string, ...args: Array<unknown>) => {
  if (debugging[context.toLowerCase()] === false) {
    return;
  }

  if (env('NEXT_DEBUG') === 'true') {
    logger.info({ context, args }, message);
  }
};

export class AppDebugger {
  public context: string;

  constructor(context: string) {
    this.context = context;
  }

  public log(message: string, ...args: Array<unknown>) {
    appLog(this.context, message, ...args);
  }
}
