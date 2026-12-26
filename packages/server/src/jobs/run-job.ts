import type { JobDefinition, JobRunIO } from "./_internal/job.ts";

type JobRegistry = {
  getDefinition: (name: string) => JobDefinition | undefined;
};

export type RunJobOptions = {
  registry: JobRegistry;
  name: string;
  payload: unknown;
  io: JobRunIO;
};

/**
 * Finds the job's definition, validates the payload with its schema and runs the handler. The
 * Workflow calls this with the registry from `jobs/client`, so a test can pass a smaller one.
 *
 * Throws, which fails the instance, when the job is unknown, disabled or the payload is invalid:
 * retrying cannot fix any of those.
 */
export const runJob = async (options: RunJobOptions) => {
  try {
    await runDefinition(options);
  } catch (error) {
    // Cloudflare keeps the error on the instance, which the project's logs don't show.
    options.io.logger.error({ err: error, job: options.name }, "Job failed");

    throw error;
  }
};

const runDefinition = async ({ registry, name, payload, io }: RunJobOptions) => {
  const definition = registry.getDefinition(name);

  if (!definition) {
    throw new Error(`Unknown job "${name}"`);
  }

  if (definition.enabled === false) {
    throw new Error(`Job "${name}" is disabled`);
  }

  let validPayload = payload;

  if (definition.trigger.schema) {
    const result = definition.trigger.schema.safeParse(payload);

    if (!result.success) {
      throw new Error(`Invalid payload for job "${name}": ${result.error.message}`);
    }

    validPayload = result.data;
  }

  await definition.handler({ payload: validPayload, io });
};
