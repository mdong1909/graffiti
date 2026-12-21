import { OrganisationMemberRole } from '@graffiti/db/enums';
import { z } from 'zod';
import { ZNameSchema } from '../name';

export const ZCreateOrganisationGroupRequestSchema = z.object({
  organisationId: z.string(),
  organisationRole: z.nativeEnum(OrganisationMemberRole),
  name: ZNameSchema,
  memberIds: z.array(z.string()),
});
