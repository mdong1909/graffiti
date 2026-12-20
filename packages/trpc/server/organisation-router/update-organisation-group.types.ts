import { OrganisationMemberRole } from '@graffiti/db/enums';
import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';

export const ZUpdateOrganisationGroupRequestSchema = z.object({
  id: z.string(),
  name: ZNameSchema.nullable().optional(),
  organisationRole: z.nativeEnum(OrganisationMemberRole).optional(),
  memberIds: z.array(z.string()).optional(),
});

export const ZUpdateOrganisationGroupResponseSchema = z.void();

export type TUpdateOrganisationGroupRequest = z.infer<typeof ZUpdateOrganisationGroupRequestSchema>;
