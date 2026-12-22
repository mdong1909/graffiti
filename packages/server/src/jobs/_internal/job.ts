import type { z } from "zod";

import type { Json } from "./json.ts";

export type SimpleTriggerJobOptions = {
  /**
   * A repeated id starts nothing and counts as success. Omit it for a fresh run each time.
   */
  id?: string;
  name: string;
  payload: unknown;
  timestamp?: number;
};

// Map the array to create a union of objects we may accept
export type TriggerJobOptions<Definitions extends ReadonlyArray<JobDefinition> = []> = {
  [K in keyof Definitions]: {
    id?: string;
    name: Definitions[K]["trigger"]["name"];
    payload: Definitions[K]["trigger"]["schema"] extends z.ZodType<infer Shape> ? Shape : unknown;
    timestamp?: number;
  };
}[number];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type JobDefinition<Name extends string = string, Schema = any> = {
  id: string;
  name: string;
  version: string;
  enabled?: boolean;
  optimizeParallelism?: boolean;
  trigger: {
    name: Name;
    schema?: z.ZodType<Schema>;
  };
  handler: (options: { payload: Schema; io: JobRunIO }) => Promise<Json | void>;
};

export type JobRunIO = {
  /**
   * Runs `callback` as one durable step: a step that finished is not run again when the job resumes
   * or retries, so put each side effect in its own task. The result is stored, so keep it small and
   * JSON-shaped (ids and storage keys, not file bytes).
   */
  runTask: <T extends Json | void | undefined>(
    cacheKey: string,
    callback: () => Promise<T>,
  ) => Promise<T>;
  /**
   * Starts another job as a durable step. The job's id comes from this run and `cacheKey` unless
   * `options.id` is set, so a replayed step starts nothing twice.
   */
  triggerJob: (cacheKey: string, options: SimpleTriggerJobOptions) => Promise<void>;
  wait: (cacheKey: string, ms: number) => Promise<void>;
  logger: {
    info: (...args: Array<unknown>) => void;
    error: (...args: Array<unknown>) => void;
    debug: (...args: Array<unknown>) => void;
    warn: (...args: Array<unknown>) => void;
    log: (...args: Array<unknown>) => void;
  };
};
