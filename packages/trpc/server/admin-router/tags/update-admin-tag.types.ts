import { AdminTagSchema } from '@graffiti/db/zod';
import { z } from 'zod';

import { ZAdminTagDataSchema } from './create-admin-tag.types';

export const ZUpdateAdminTagRequestSchema = z.object({
  tagId: z.string(),
  data: ZAdminTagDataSchema.partial(),
});

export const ZUpdateAdminTagResponseSchema = AdminTagSchema;

export type TUpdateAdminTagRequest = z.infer<typeof ZUpdateAdminTagRequestSchema>;
export type TUpdateAdminTagResponse = z.infer<typeof ZUpdateAdminTagResponseSchema>;
