import { z } from "zod";

import { zEmail } from "../../utils/zod.ts";
import { ZMemberAccessSchema } from "./member-access.ts";

export const ZCreateTeamMemberInvitesRequestSchema = z.object({
  estateId: z.number().describe("The team to invite the users to"),
  invitations: z
    .array(
      ZMemberAccessSchema.extend({
        email: zEmail().trim().toLowerCase(),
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
