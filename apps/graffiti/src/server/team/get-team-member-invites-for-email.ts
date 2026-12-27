import type { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, gt } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMemberInvites } from "../../../db/schema/index";
import { isInviteForEmail } from "./pending-invite";

type GetTeamMemberInvitesForEmailOptions = {
  /**
   * The signed-in user's email: they see the invites sent to it, tokens included, and nobody else's.
   */
  email: string;
  status?: EstateMemberInviteStatus;
};

/**
 * The team invites sent to an email that have not expired, each with the team that sent it.
 */
export const getTeamMemberInvitesForEmail = async ({
  email,
  status,
}: GetTeamMemberInvitesForEmailOptions) =>
  await db.query.estateMemberInvites.findMany({
    where: and(
      isInviteForEmail(email),
      gt(estateMemberInvites.expiresAt, new Date()),
      status === undefined ? undefined : eq(estateMemberInvites.status, status),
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
