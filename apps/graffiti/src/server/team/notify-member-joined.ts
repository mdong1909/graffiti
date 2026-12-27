import { logger } from "@graffiti/shared/utils/logger.ts";

import type { jobs as jobsClient } from "../jobs/client";

type NotifyMemberJoinedOptions = {
  estateId: number;
  memberUserId: number;
  jobs: Pick<typeof jobsClient, "triggerJob">;
};

/**
 * Tells the team's admins that someone joined. It never throws: the membership is already saved, so a failure here
 * must not look like a failed join, which would undo the account.
 */
export const notifyMemberJoined = async ({
  estateId,
  memberUserId,
  jobs,
}: NotifyMemberJoinedOptions) => {
  try {
    await jobs.triggerJob({
      name: "send.team-member-joined.email",
      payload: {
        estateId,
        memberUserId,
      },
    });
  } catch (error) {
    logger.error({
      msg: "Failed to announce a new member",
      estateId,
      memberUserId,
      error,
    });
  }
};
