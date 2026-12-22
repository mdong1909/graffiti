import { z } from "zod";

import { TeamMemberRole } from "../../records/enums.ts";
import { zEmail } from "../../utils/zod.ts";

export const ZCreateTeamMemberInvitesRequestSchema = z.object({
  teamId: z.number().describe("The team to invite the users to"),
  invitations: z
    .array(
      z.object({
        email: zEmail().trim().toLowerCase(),
        role: z.nativeEnum(TeamMemberRole),
      }),
    )
    .min(1)
    .refine(
      (invitations) => {
        const emails = invitations.map((invitation) => invitation.email);

        return new Set(emails).size === emails.length;
      },
      {
        message: "Emails must be unique, no duplicate values allowed",
      },
    ),
});

export type TCreateTeamMemberInvitesRequest = z.infer<typeof ZCreateTeamMemberInvitesRequestSchema>;
