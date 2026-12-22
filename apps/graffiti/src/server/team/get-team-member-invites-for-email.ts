import type { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMemberInvites } from "../../../db/schema/index";

type GetTeamMemberInvitesForEmailOptions = {
  /**
   * The signed-in user's email: they see the invites sent to it, tokens included, and nobody else's.
   */
  email: string;
  status?: TeamMemberInviteStatus;
};

/**
 * The team invites sent to an email, each with the team that sent it.
 */
export const getTeamMemberInvitesForEmail = async ({
  email,
  status,
}: GetTeamMemberInvitesForEmailOptions) =>
  await db.query.teamMemberInvites.findMany({
    where: and(
      eq(teamMemberInvites.email, email),
      status === undefined ? undefined : eq(teamMemberInvites.status, status),
    ),
    with: {
      team: {
        columns: {
          id: true,
          name: true,
          url: true,
          avatarImageId: true,
        },
      },
    },
  });
