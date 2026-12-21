import { OrganisationMemberRole } from '@graffiti/db/enums';
import { z } from 'zod';

import { ZNameSchema } from '../name';
import { ZTeamUrlSchema } from '../team-url';
import { ZSubscriptionClaimDataSchema } from './subscription-claim';

/**
 * What an admin may change on an organisation: its details, its claims, and the claim it inherits flags from.
 */
export const ZAdminOrganisationDataSchema = z.object({
  name: ZNameSchema.optional(),
  url: ZTeamUrlSchema.optional(),
  claims: ZSubscriptionClaimDataSchema.omit({
    name: true,
  }).optional(),
  originalSubscriptionClaimId: z.string().optional(),
});

export type TAdminOrganisationData = z.infer<typeof ZAdminOrganisationDataSchema>;

/**
 * The roles an admin can give an organisation member. `OWNER` is not a stored role: it transfers ownership.
 */
export const ZAdminOrganisationRoleSelectionSchema = z.enum([
  'OWNER',
  OrganisationMemberRole.ADMIN,
  OrganisationMemberRole.MANAGER,
  OrganisationMemberRole.MEMBER,
]);

export type TAdminOrganisationRoleSelection = z.infer<typeof ZAdminOrganisationRoleSelectionSchema>;
