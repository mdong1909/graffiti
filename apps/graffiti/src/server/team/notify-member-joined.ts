import { logger } from "@graffiti/shared/utils/logger.ts";

import type { jobs as jobsClient } from "../jobs/client";

type NotifyMemberJoinedOptions = {
  teamId: number;
  memberUserId: number;
  jobs: Pick<typeof jobsClient, "triggerJob">;
};

/**
 * Tells the team's managers that someone joined. It never throws: the membership is already saved, so a failure here
 * must not look like a failed join, which would undo the account.
 */
export const notifyMemberJoined = async ({
  teamId,
  memberUserId,
  jobs,
}: NotifyMemberJoinedOptions) => {
  try {
    await jobs.triggerJob({
      name: "send.team-member-joined.email",
      payload: {
        teamId,
        memberUserId,
      },
    });
  } catch (error) {
    logger.error({
      msg: "Failed to announce a new member",
      teamId,
      memberUserId,
      error,
    });
  }
};
