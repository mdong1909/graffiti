import type { Context as HonoContext } from 'hono';
import type { Context, Handler, InngestFunction, Logger } from 'inngest';
import { Inngest as InngestClient } from 'inngest';
import { serve as createHonoPagesRoute } from 'inngest/hono';

import { env } from '../../utils/env';
import type { JobDefinition, JobRunIO, SimpleTriggerJobOptions } from './_internal/job';
import { BaseJobProvider } from './base';

export class InngestJobProvider extends BaseJobProvider {
  private static _instance: InngestJobProvider;

  private _client: InngestClient;
  private _functions: Array<InngestFunction<InngestFunction.Options, Handler.Any, Handler.Any>> = [];

  private constructor(options: { client: InngestClient }) {
    super();

    this._client = options.client;
  }

  static getInstance() {
    if (!InngestJobProvider._instance) {
      const client = new InngestClient({
        id: env('NEXT_PRIVATE_INNGEST_APP_ID') || 'documenso-app',
        eventKey: env('INNGEST_EVENT_KEY') || env('NEXT_PRIVATE_INNGEST_EVENT_KEY'),
        logger: console,
      });

      InngestJobProvider._instance = new InngestJobProvider({ client });
    }

    return InngestJobProvider._instance;
  }

  public defineJob<N extends string, T>(job: JobDefinition<N, T>): void {
    const triggerConfig: { cron: string } | { event: N } = job.trigger.cron
      ? { cron: job.trigger.cron }
      : { event: job.trigger.name };

    const fn = this._client.createFunction(
      {
        id: job.id,
        name: job.name,
        optimizeParallelism: job.optimizeParallelism ?? false,
      },
      triggerConfig,
      async (ctx) => {
        const io = this.convertInngestIoToJobRunIo(ctx);

        const data: unknown = ctx.event.data;
        // Event payloads are validated by the trigger schema; cron jobs define none and ignore their payload.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- See above.
        const payload = job.trigger.schema ? job.trigger.schema.parse(data) : (data as T);

        await job.handler({ payload, io });
      },
    );

    this._functions.push(fn);
  }

  public async triggerJob(options: SimpleTriggerJobOptions): Promise<void> {
    await this._client.send({
      id: options.id,
      name: options.name,
      data: options.payload,
      ts: options.timestamp,
    });
  }

  public getApiHandler() {
    return async (context: HonoContext) => {
      const handler = createHonoPagesRoute({
        client: this._client,
        functions: this._functions,
      });

      return await handler(context);
    };
  }

  private convertInngestIoToJobRunIo(ctx: Context.Any & { logger: Logger }) {
    const { step } = ctx;

    return {
      wait: step.sleep,
      logger: {
        info: (...args: Parameters<Logger['info']>) => ctx.logger.info(...args),
        debug: (...args: Parameters<Logger['debug']>) => ctx.logger.debug(...args),
        error: (...args: Parameters<Logger['error']>) => ctx.logger.error(...args),
        warn: (...args: Parameters<Logger['warn']>) => ctx.logger.warn(...args),
        log: (...args: Parameters<Logger['info']>) => ctx.logger.info(...args),
      },
      runTask: async (cacheKey, callback) => {
        const result = await step.run(cacheKey, callback);

        // Inngest types the result as the JSON round trip of T. T is already constrained to Json, so the shape is the same.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- See above.
        return result as typeof callback extends () => Promise<infer R> ? R : never;
      },
      triggerJob: async (cacheKey, payload) => {
        await step.sendEvent(cacheKey, {
          ...payload,
          timestamp: payload.timestamp,
        });
      },
    } satisfies JobRunIO;
  }
}
