import { db } from "@graffiti/db";
import { teams } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { sendTeamDeleteEmail } from "../../../server-only/team/delete-team";
import { deleteTeamData } from "../../../server-only/team/delete-team-data";
import type { JobRunIO } from "../../client/_internal/job";
import type { TAdminDeleteTeamJobDefinition } from "./admin-delete-team";

export const run = async ({
  payload,
  io,
}: {
  payload: TAdminDeleteTeamJobDefinition;
  io: JobRunIO;
}) => {
  const { teamId, sendEmailToOwner, requestedByUserId } = payload;

  // Stored in a task so a retried run reads the team as it was before the delete.
  const team = await io.runTask("get-team", async () => {
    io.logger.info(`User ${requestedByUserId} is deleting team ${teamId}`);

    const row = await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      columns: {
        id: true,
        name: true,
        url: true,
        teamGlobalSettingsId: true,
        teamClaimId: true,
        teamAuthenticationPortalId: true,
      },
      with: {
        owner: {
          columns: {
            email: true,
          },
        },
      },
    });

    return row ?? null;
  });

  // Already deleted by an earlier run or another path: a no-op, so the job doesn't retry forever.
  if (!team) {
    return;
  }

  await io.runTask("delete-team", async () => {
    await deleteTeamData({ team });
  });

  if (sendEmailToOwner) {
    await io.runTask("send-team-deleted-email", async () => {
      await sendTeamDeleteEmail({
        email: team.owner.email,
        team,
        deletedByAdmin: true,
      });
    });
  }
};
