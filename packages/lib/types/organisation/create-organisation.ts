import { z } from 'zod';
import { ZNameSchema } from '../name';

export const ZCreateOrganisationRequestSchema = z.object({
  name: ZNameSchema,
});
