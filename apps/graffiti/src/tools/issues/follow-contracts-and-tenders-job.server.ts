import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION_ID = "internal.follow-contracts-and-tenders";

const FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION_SCHEMA = z.object({});

type TFollowContractsAndTendersJobDefinition = z.infer<
  typeof FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION_SCHEMA
>;

/** Keeps the issues of contracts and tenders in step with them. */
export const FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION = {
  id: FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION_ID,
  name: "Follow Contracts And Tenders",
  version: "1.0.0",
  trigger: {
    name: FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION_ID,
    schema: FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ io }) => {
    const { followContractsAndTenders } = await import("./follow-contracts-and-tenders.server");

    await io.runTask("follow-contracts-and-tenders", async () => await followContractsAndTenders());
  },
} as const satisfies JobDefinition<
  typeof FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION_ID,
  TFollowContractsAndTendersJobDefinition
>;
