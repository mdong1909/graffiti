import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const REPORT_QUIET_ISSUES_JOB_DEFINITION_ID = "internal.report-quiet-issues";

const REPORT_QUIET_ISSUES_JOB_DEFINITION_SCHEMA = z.object({});

type TReportQuietIssuesJobDefinition = z.infer<typeof REPORT_QUIET_ISSUES_JOB_DEFINITION_SCHEMA>;

/** Tells the feed which issues have gone quiet. */
export const REPORT_QUIET_ISSUES_JOB_DEFINITION = {
  id: REPORT_QUIET_ISSUES_JOB_DEFINITION_ID,
  name: "Report Quiet Issues",
  version: "1.0.0",
  trigger: {
    name: REPORT_QUIET_ISSUES_JOB_DEFINITION_ID,
    schema: REPORT_QUIET_ISSUES_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ io }) => {
    const { reportQuietIssues } = await import("./report-quiet.server");

    await io.runTask("report-quiet-issues", async () => await reportQuietIssues(new Date()));
  },
} as const satisfies JobDefinition<
  typeof REPORT_QUIET_ISSUES_JOB_DEFINITION_ID,
  TReportQuietIssuesJobDefinition
>;
