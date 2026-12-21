import { ReadStatus } from '@graffiti/db/enums';
import { z } from 'zod';

export const ZGetInboxCountRequestSchema = z
  .object({
    readStatus: z.nativeEnum(ReadStatus).optional(),
  })
  .optional();

export const ZGetInboxCountResponseSchema = z.object({
  count: z.number(),
});
