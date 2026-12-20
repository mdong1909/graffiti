import { OrganisationMemberRoleSchema } from '@graffiti/db/zod';
import { ZOrganisationManySchema } from '@graffiti/lib/types/organisation';
import { z } from 'zod';

export const ZGetOrganisationsRequestSchema = z.void();

export const ZGetOrganisationsResponseSchema = ZOrganisationManySchema.extend({
  currentOrganisationRole: OrganisationMemberRoleSchema,
  currentMemberId: z.string(),
}).array();

export type TGetOrganisationsResponse = z.infer<typeof ZGetOrganisationsResponseSchema>;
