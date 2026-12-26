import { describe, expect, it, vi } from "vite-plus/test";
import { z } from "zod";

import type { JobDefinition, JobRunIO } from "./_internal/job.ts";
import { runJob } from "./run-job.ts";

const createIo = (): JobRunIO => ({
  runTask: async (_key, callback) => await callback(),
  triggerJob: async () => {},
  wait: async () => {},
  logger: {
    info: () => {},
    error: () => {},
    debug: () => {},
    warn: () => {},
    log: () => {},
  },
});

const createRegistry = (definition: JobDefinition) => ({
  getDefinition: (name: string) => (name === definition.trigger.name ? definition : undefined),
});

describe("runJob", () => {
  it("passes the parsed payload to the handler", async () => {
    const handler = vi.fn(async () => {});

    const registry = createRegistry({
      id: "test.job",
      name: "Test job",
      version: "1.0.0",
      trigger: {
        name: "test.job",
        schema: z.object({
          count: z.coerce.number(),
        }),
      },
      handler,
    });

    await runJob({ registry, name: "test.job", payload: { count: "3" }, io: createIo() });

    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ payload: { count: 3 } }));
  });

  it("rejects a payload the schema does not accept without running the handler", async () => {
    const handler = vi.fn(async () => {});

    const registry = createRegistry({
      id: "test.job",
      name: "Test job",
      version: "1.0.0",
      trigger: {
        name: "test.job",
        schema: z.object({
          envelopeId: z.string(),
        }),
      },
      handler,
    });

    await expect(
      runJob({ registry, name: "test.job", payload: { envelopeId: 7 }, io: createIo() }),
    ).rejects.toThrow('Invalid payload for job "test.job"');

    expect(handler).not.toHaveBeenCalled();
  });

  it("rejects an unknown job name", async () => {
    const registry = createRegistry({
      id: "test.job",
      name: "Test job",
      version: "1.0.0",
      trigger: {
        name: "test.job",
      },
      handler: async () => {},
    });

    await expect(
      runJob({ registry, name: "other.job", payload: {}, io: createIo() }),
    ).rejects.toThrow('Unknown job "other.job"');
  });

  it("refuses a disabled job", async () => {
    const handler = vi.fn(async () => {});

    const registry = createRegistry({
      id: "test.job",
      name: "Test job",
      version: "1.0.0",
      enabled: false,
      trigger: {
        name: "test.job",
      },
      handler,
    });

    await expect(
      runJob({ registry, name: "test.job", payload: {}, io: createIo() }),
    ).rejects.toThrow("disabled");

    expect(handler).not.toHaveBeenCalled();
  });

  it("logs the job that failed and why, and still fails", async () => {
    const logged: Array<unknown> = [];
    const io = createIo();
    const error = new Error("Document is not complete");

    const registry = createRegistry({
      id: "test.job",
      name: "Test job",
      version: "1.0.0",
      trigger: {
        name: "test.job",
      },
      handler: async () => {
        throw error;
      },
    });

    await expect(
      runJob({
        registry,
        name: "test.job",
        payload: {},
        io: {
          ...io,
          logger: {
            ...io.logger,
            error: (fields) => logged.push(fields),
          },
        },
      }),
    ).rejects.toThrow("Document is not complete");

    expect(logged).toEqual([{ err: error, job: "test.job" }]);
  });
});
