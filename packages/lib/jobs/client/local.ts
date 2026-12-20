import { db } from '@graffiti/db';
import { BackgroundJobStatus } from '@graffiti/db/enums';
import { isUniqueViolation } from '@graffiti/db/errors';
import { backgroundJobTasks, backgroundJobs } from '@graffiti/db/schema';
import { sha256 } from '@noble/hashes/sha2';
import { CronExpressionParser } from 'cron-parser';
import { and, eq, sql } from 'drizzle-orm';
import type { Context as HonoContext } from 'hono';

import { NEXT_PRIVATE_INTERNAL_WEBAPP_URL } from '../../constants/app';
import { sign } from '../../server-only/crypto/sign';
import { verify } from '../../server-only/crypto/verify';
import { logger } from '../../utils/logger';
import { ZSimpleTriggerJobOptionsSchema } from './_internal/job';
import type { JobDefinition, JobRunIO, SimpleTriggerJobOptions } from './_internal/job';
import { createJobLogger } from './_internal/job-logger';
import type { Json } from './_internal/json';
import { BaseJobProvider } from './base';

/**
 * Build a deterministic BackgroundJob ID for a cron run so that multiple
 * instances of the local provider racing to enqueue the same slot will
 * collide on the primary key instead of creating duplicates.
 */
const createCronRunId = (jobId: string, scheduledFor: Date): string => {
  const key = `cron:${jobId}:${scheduledFor.toISOString()}`;
  const hash = Buffer.from(sha256(key)).toString('hex').slice(0, 24);

  return `cron_${hash}`;
};

type CronJobEntry = {
  definition: JobDefinition;
  cron: string;
  lastTickAt: Date;
};

const CRON_POLL_INTERVAL_MS = 30_000; // 30 seconds
const CRON_POLL_JITTER_MS = 5000; // 0-5 seconds random offset

export class LocalJobProvider extends BaseJobProvider {
  private static _instance: LocalJobProvider;

  private _jobDefinitions: Record<string, JobDefinition> = {};
  private _cronJobs: Array<CronJobEntry> = [];
  private _cronPoller: NodeJS.Timeout | null = null;

  private constructor() {
    super();
  }

  static getInstance() {
    if (!LocalJobProvider._instance) {
      LocalJobProvider._instance = new LocalJobProvider();
    }

    return LocalJobProvider._instance;
  }

  public defineJob<N extends string, T>(definition: JobDefinition<N, T>) {
    this._jobDefinitions[definition.id] = {
      ...definition,
      enabled: definition.enabled ?? true,
    };

    if (definition.trigger.cron && definition.enabled !== false) {
      const alreadyRegistered = this._cronJobs.some((job) => job.definition.id === definition.id);

      if (!alreadyRegistered) {
        this._cronJobs.push({
          definition: {
            ...definition,
            enabled: definition.enabled ?? true,
          },
          cron: definition.trigger.cron,
          lastTickAt: new Date(),
        });

        logger.info(`[JOBS]: Registered cron job ${definition.id} (${definition.trigger.cron})`);
      }
    }
  }

  /**
   * Start the single cron poller for all registered cron jobs.
   *
   * Must be called explicitly at application startup after all jobs have been
   * defined. The poller runs every 30 seconds (+ random jitter to avoid
   * thundering herd across instances) and evaluates all registered cron jobs
   * for due slots.
   *
   * For each due slot it creates a BackgroundJob row with a deterministic ID.
   * If the insert succeeds the job is dispatched; if it fails with a unique
   * constraint violation (23505) another instance already claimed that slot.
   */
  public override startCron() {
    if (this._cronPoller) {
      return;
    }

    if (this._cronJobs.length === 0) {
      return;
    }

    const tick = () => {
      const jitter = Math.floor(Math.random() * CRON_POLL_JITTER_MS);

      this._cronPoller = setTimeout(() => {
        void this.processCronTick().finally(tick);
      }, CRON_POLL_INTERVAL_MS + jitter);
    };

    tick();

    logger.info(`[JOBS]: Started cron poller for ${this._cronJobs.length} job(s)`);
  }

  private async processCronTick() {
    for (const cronJob of this._cronJobs) {
      try {
        const dueSlots = this.getDueCronSlots(cronJob);

        cronJob.lastTickAt = new Date();

        // Only take the latest slot — sweep-style jobs don't need to catch up
        // every missed slot after downtime, just the most recent one.
        const scheduledFor = dueSlots.at(-1);

        if (!scheduledFor) {
          continue;
        }
        const deterministicId = createCronRunId(cronJob.definition.id, scheduledFor);

        const pendingJob = await db
          .insert(backgroundJobs)
          .values({
            id: deterministicId,
            jobId: cronJob.definition.id,
            name: cronJob.definition.name,
            version: cronJob.definition.version,
            payload: { scheduledFor: scheduledFor.toISOString() },
          })
          .returning()
          .then(([job]) => job ?? null)
          .catch((error: unknown) => {
            // Unique violation: another instance already enqueued this slot.
            if (isUniqueViolation(error)) {
              return null;
            }

            throw error;
          });

        if (!pendingJob) {
          continue;
        }

        await this.submitJobToEndpoint({
          jobId: pendingJob.id,
          jobDefinitionId: pendingJob.jobId,
          data: {
            name: cronJob.definition.trigger.name,
            payload: { scheduledFor: scheduledFor.toISOString() },
          },
          isRetry: false,
        });
      } catch (error) {
        logger.error({ err: error }, `[JOBS]: Cron tick failed for ${cronJob.definition.id}`);
      }
    }
  }

  /**
   * Use cron-parser to find all cron slots that are due between the last tick
   * and now.
   */
  private getDueCronSlots(cronJob: CronJobEntry): Array<Date> {
    const expr = CronExpressionParser.parse(cronJob.cron, {
      currentDate: cronJob.lastTickAt,
    });

    const now = new Date();
    const slots: Array<Date> = [];

    let next = expr.next();

    while (next.toDate() <= now) {
      slots.push(next.toDate());
      next = expr.next();
    }

    return slots;
  }

  public async triggerJob(options: SimpleTriggerJobOptions) {
    const eligibleJobs = Object.values(this._jobDefinitions).filter((job) => job.trigger.name === options.name);

    await Promise.all(
      eligibleJobs.map(async (job) => {
        const [pendingJob] = await db
          .insert(backgroundJobs)
          .values({
            jobId: job.id,
            name: job.name,
            version: job.version,
            payload: options.payload,
          })
          .returning();

        if (!pendingJob) {
          throw new Error('Failed to create background job');
        }

        await this.submitJobToEndpoint({
          jobId: pendingJob.id,
          jobDefinitionId: pendingJob.jobId,
          data: options,
          isRetry: false,
        });
      }),
    );
  }

  public getApiHandler(): (c: HonoContext) => Promise<Response | void> {
    return async (c: HonoContext) => {
      const req = c.req;

      if (req.method !== 'POST') {
        return c.text('Method not allowed', 405);
      }

      const jobId = req.header('x-job-id');
      const signature = req.header('x-job-signature');
      const isRetry = req.header('x-job-retry') !== undefined;

      const options = await req
        .json()
        .then(async (data) => ZSimpleTriggerJobOptionsSchema.parseAsync(data))
        .then((data) => data as SimpleTriggerJobOptions)
        .catch(() => null);

      if (!options) {
        return c.text('Bad request', 400);
      }

      const definition = this._jobDefinitions[options.name];

      if (typeof jobId !== 'string' || typeof signature !== 'string' || typeof options !== 'object') {
        return c.text('Bad request', 400);
      }

      if (!definition) {
        return c.text('Job not found', 404);
      }

      if (definition && !definition.enabled) {
        logger.info({ optionsName: options.name }, 'Attempted to trigger a disabled job');

        return c.text('Job not found', 404);
      }

      if (!signature || !verify(options, signature)) {
        return c.text('Unauthorized', 401);
      }

      let payload = options.payload;

      if (definition.trigger.schema) {
        const result = definition.trigger.schema.safeParse(payload);

        if (!result.success) {
          return c.text('Bad request', 400);
        }

        payload = result.data;
      }

      logger.info({ payload }, `[JOBS]: Triggering job ${options.name} with payload`);

      const claimedJobs = await db
        .update(backgroundJobs)
        .set({
          status: BackgroundJobStatus.PROCESSING,
          retried: sql`${backgroundJobs.retried} + ${isRetry ? 1 : 0}`,
          lastRetriedAt: isRetry ? new Date() : undefined,
        })
        .where(and(eq(backgroundJobs.id, jobId), eq(backgroundJobs.status, BackgroundJobStatus.PENDING)))
        .returning()
        .catch(() => []);

      let backgroundJob = claimedJobs[0];

      if (!backgroundJob) {
        return c.text('Job not found', 404);
      }

      try {
        await definition.handler({
          payload,
          io: this.createJobRunIO(jobId),
        });

        backgroundJob = await this.updateProcessingJob(jobId, {
          status: BackgroundJobStatus.COMPLETED,
          completedAt: new Date(),
        });
      } catch (error) {
        logger.info({ err: error }, `[JOBS]: Job ${options.name} failed`);

        const taskHasExceededRetries = error instanceof BackgroundTaskExceededRetriesError;
        const jobHasExceededRetries =
          backgroundJob.retried >= backgroundJob.maxRetries && !(error instanceof BackgroundTaskFailedError);

        if (taskHasExceededRetries || jobHasExceededRetries) {
          await this.updateProcessingJob(jobId, {
            status: BackgroundJobStatus.FAILED,
            completedAt: new Date(),
          });

          return c.text('Task exceeded retries', 500);
        }

        backgroundJob = await this.updateProcessingJob(jobId, {
          status: BackgroundJobStatus.PENDING,
        });

        await this.submitJobToEndpoint({
          jobId,
          jobDefinitionId: backgroundJob.jobId,
          data: options,
          isRetry: true,
        });
      }

      return c.text('OK', 200);
    };
  }

  /** Throws when the job is no longer PROCESSING. */
  private async updateProcessingJob(jobId: string, data: Partial<typeof backgroundJobs.$inferInsert>) {
    const [job] = await db
      .update(backgroundJobs)
      .set(data)
      .where(and(eq(backgroundJobs.id, jobId), eq(backgroundJobs.status, BackgroundJobStatus.PROCESSING)))
      .returning();

    if (!job) {
      throw new Error(`Background job ${jobId} is not in PROCESSING state`);
    }

    return job;
  }

  private async submitJobToEndpoint(options: {
    jobId: string;
    jobDefinitionId: string;
    data: SimpleTriggerJobOptions;
    isRetry?: boolean;
  }) {
    const { jobId, jobDefinitionId, data, isRetry } = options;

    const endpoint = `${NEXT_PRIVATE_INTERNAL_WEBAPP_URL()}/api/jobs/${jobDefinitionId}/${jobId}`;
    const signature = sign(data);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Job-Id': jobId,
      'X-Job-Signature': signature,
    };

    if (isRetry) {
      headers['X-Job-Retry'] = '1';
    }

    logger.info({ endpoint }, 'Submitting job to endpoint');
    await Promise.race([
      fetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(data),
        headers,
      }).catch(() => null),
      new Promise((resolve) => {
        setTimeout(resolve, 150);
      }),
    ]);
  }

  private createJobRunIO(jobId: string): JobRunIO {
    return {
      runTask: async <T extends void | Json>(cacheKey: string, callback: () => Promise<T>) => {
        const hashedKey = Buffer.from(sha256(cacheKey)).toString('hex');

        const taskId = `task-${hashedKey}--${jobId}`;

        let task = await db.query.backgroundJobTasks.findFirst({
          where: and(eq(backgroundJobTasks.id, taskId), eq(backgroundJobTasks.jobId, jobId)),
        });

        if (!task) {
          const [createdTask] = await db
            .insert(backgroundJobTasks)
            .values({
              id: taskId,
              name: cacheKey,
              jobId,
              status: BackgroundJobStatus.PENDING,
            })
            .returning();

          task = createdTask;
        }

        if (!task) {
          throw new Error('Failed to create background job task');
        }

        if (task.status === BackgroundJobStatus.COMPLETED) {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The result was stored by this task's own callback, whose return type is T.
          return task.result as T;
        }

        if (task.retried >= 3) {
          throw new BackgroundTaskExceededRetriesError('Task exceeded retries');
        }

        try {
          const result = await callback();

          await db
            .update(backgroundJobTasks)
            .set({
              status: BackgroundJobStatus.COMPLETED,
              result: result === null ? sql`'null'::jsonb` : result,
              completedAt: new Date(),
            })
            .where(and(eq(backgroundJobTasks.id, task.id), eq(backgroundJobTasks.jobId, jobId)));

          return result;
        } catch (error) {
          await db
            .update(backgroundJobTasks)
            .set({
              status: BackgroundJobStatus.PENDING,
              retried: sql`${backgroundJobTasks.retried} + 1`,
            })
            .where(and(eq(backgroundJobTasks.id, task.id), eq(backgroundJobTasks.jobId, jobId)));

          logger.info({ err: error }, `[JOBS:${task.id}] Task failed`);

          throw new BackgroundTaskFailedError('Task failed');
        }
      },
      triggerJob: async (_cacheKey, payload) => await this.triggerJob(payload),
      logger: createJobLogger(jobId),
      wait: async () => {
        throw new Error('Not implemented');
      },
    };
  }
}

class BackgroundTaskFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackgroundTaskFailedError';
  }
}

class BackgroundTaskExceededRetriesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackgroundTaskExceededRetriesError';
  }
}
