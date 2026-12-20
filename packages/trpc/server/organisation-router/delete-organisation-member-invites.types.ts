import { z } from 'zod';

export const ZDeleteOrganisationMemberInvitesRequestSchema = z.object({
  organisationId: z.string(),
  invitationIds: z.array(z.string()).refine((items) => new Set(items).size === items.length, {
    message: 'Invitation IDs must be unique, no duplicate values allowed',
  }),
});

export const ZDeleteOrganisationMemberInvitesResponseSchema = z.void();
