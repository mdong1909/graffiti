import { z } from 'zod';

export const ZResendOrganisationMemberInviteRequestSchema = z.object({
  organisationId: z.string(),
  invitationId: z.string(),
});

export const ZResendOrganisationMemberInviteResponseSchema = z.void();
