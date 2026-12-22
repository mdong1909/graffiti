import "../src/server/setup";

import { jobs } from "@graffiti/lib/jobs/client";
import { runJob } from "@graffiti/lib/jobs/client/run-job";
import { createWorkflowJobIo } from "@graffiti/lib/jobs/client/workflow-io";
import { defineWorkflow } from "void/workflows";
import { z } from "zod";

import { startJobInstance } from "../src/server/jobs/void-job-provider";
import { applyWorkerBindings } from "../src/server/runtime-bindings";

// One Workflow runs every job. The job's own schema validates `payload`, because it differs per job.
export default defineWorkflow({
  params: z.object({
    name: z.string().min(1),
    payload: z.unknown(),
  }),
  async run(event, step, { env }) {
    applyWorkerBindings(env);

    const io = createWorkflowJobIo({
      instanceId: event.instanceId,
      step: {
        do: async (name, callback) =>
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `runTask` only passes JSON-shaped results, which Cloudflare can persist.
          (await step.do(name, callback as never)) as Awaited<ReturnType<typeof callback>>,
        sleep: async (name, durationMs) => {
          await step.sleep(name, durationMs);
        },
      },
      startJob: startJobInstance,
    });

    await runJob({
      registry: jobs,
      name: event.payload.name,
      payload: event.payload.payload,
      io,
    });
  },
});
