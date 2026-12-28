import { jobs } from "../../../src/server/jobs/client";
import { closeIssuesOfEndedTenders } from "../../../src/tools/issues/follow-contracts-and-tenders.server";
import { reportQuietIssues } from "../../../src/tools/issues/report-quiet.server";

/**
 * What the app's crons do: end expired links, close the issues of tenders that ended in the last day, and tell of quiet
 * issues. Contracts from before issues get none, or the 1,000 documents of the medium account would open hundreds.
 */
export const runDailyJobs = async () => {
  await jobs.triggerJob({
    name: "internal.expire-recipients-sweep",
    payload: {},
  });
  await closeIssuesOfEndedTenders();
  await reportQuietIssues(new Date());
};
