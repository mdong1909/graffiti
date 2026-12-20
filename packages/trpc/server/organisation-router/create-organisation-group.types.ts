import { OrganisationMemberRole } from '@graffiti/db/enums';
import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';

export const ZCreateOrganisationGroupRequestSchema = z.object({
  organisationId: z.string(),
  organisationRole: z.nativeEnum(OrganisationMemberRole),
  name: ZNameSchema,
  memberIds: z.array(z.string()),
});

export const ZCreateOrganisationGroupResponseSchema = z.void();
