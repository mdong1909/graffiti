import { z } from 'zod';

import { ZSuccessResponseSchema } from '../../schema';

export const ZDeleteAttachmentRequestSchema = z.object({
  id: z.string(),
});

export const ZDeleteAttachmentResponseSchema = ZSuccessResponseSchema;
