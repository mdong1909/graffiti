import { OrganisationMemberRole } from '@graffiti/db/enums';
import { z } from 'zod';
import { ZNameSchema } from '../name';

export const ZUpdateOrganisationGroupRequestSchema = z.object({
  id: z.string(),
  name: ZNameSchema.nullable().optional(),
  organisationRole: z.nativeEnum(OrganisationMemberRole).optional(),
  memberIds: z.array(z.string()).optional(),
});

export type TUpdateOrganisationGroupRequest = z.infer<typeof ZUpdateOrganisationGroupRequestSchema>;
