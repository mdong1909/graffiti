import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const CLEAN_UP_AI_ACCESS_JOB_DEFINITION_ID = "internal.clean-up-ai-access";

const CLEAN_UP_AI_ACCESS_JOB_DEFINITION_SCHEMA = z.object({});

type TCleanUpAiAccessJobDefinition = z.infer<typeof CLEAN_UP_AI_ACCESS_JOB_DEFINITION_SCHEMA>;

const BATCH_SIZE = 1000;

/** Ends the AI apps' connections past their time, and deletes what was kept about them past its own. */
export const CLEAN_UP_AI_ACCESS_JOB_DEFINITION = {
  id: CLEAN_UP_AI_ACCESS_JOB_DEFINITION_ID,
  name: "Clean Up AI Access",
  version: "1.0.0",
  trigger: {
    name: CLEAN_UP_AI_ACCESS_JOB_DEFINITION_ID,
    schema: CLEAN_UP_AI_ACCESS_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ io }) => {
    const { deleteUnclaimedApps, endLapsedConnections } =
      await import("../../../ai-access/clean-up");
    const { deleteOldAiReads } = await import("../../../ai-access/reads");

    await io.runTask("end-lapsed-connections", async () => await endLapsedConnections(new Date()));

    let deleted: number;
    let batch = 0;

    do {
      batch += 1;

      deleted = await io.runTask(
        `delete-reads-${batch}`,
        async () => await deleteOldAiReads(new Date(), BATCH_SIZE),
      );
    } while (deleted >= BATCH_SIZE);

    await io.runTask("delete-unclaimed-apps", async () => await deleteUnclaimedApps(new Date()));
  },
} as const satisfies JobDefinition<
  typeof CLEAN_UP_AI_ACCESS_JOB_DEFINITION_ID,
  TCleanUpAiAccessJobDefinition
>;
