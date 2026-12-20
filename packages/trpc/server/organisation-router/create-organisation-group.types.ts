import { ZNameSchema } from '@graffiti/lib/types/name';
import { OrganisationMemberRole } from '@prisma/client';
import { z } from 'zod';

export const ZCreateOrganisationGroupRequestSchema = z.object({
  organisationId: z.string(),
  organisationRole: z.nativeEnum(OrganisationMemberRole),
  name: ZNameSchema,
  memberIds: z.array(z.string()),
});

export const ZCreateOrganisationGroupResponseSchema = z.void();
