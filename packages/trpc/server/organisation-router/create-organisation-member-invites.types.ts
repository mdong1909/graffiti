import { OrganisationMemberRole } from '@graffiti/db/enums';
import { zEmail } from '@graffiti/lib/utils/zod';
import { z } from 'zod';

export const ZCreateOrganisationMemberInvitesRequestSchema = z.object({
  organisationId: z.string().describe('The organisation to invite the user to'),
  invitations: z
    .array(
      z.object({
        email: zEmail().trim().toLowerCase(),
        organisationRole: z.nativeEnum(OrganisationMemberRole),
      }),
    )
    .min(1)
    .refine(
      (invitations) => {
        const emails = invitations
          .filter((invitation) => invitation.email !== undefined)
          .map((invitation) => invitation.email);

        return new Set(emails).size === emails.length;
      },
      {
        message: 'Emails must be unique, no duplicate values allowed',
      },
    ),
});

export const ZCreateOrganisationMemberInvitesResponseSchema = z.void();

export type TCreateOrganisationMemberInvitesRequestSchema = z.infer<
  typeof ZCreateOrganisationMemberInvitesRequestSchema
>;
