import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';

export const ZFindUserSecurityAuditLogsSchema = z.object({
  page: z.number().optional(),
  perPage: z.number().optional(),
});

export const ZUpdateProfileMutationSchema = z.object({
  name: ZNameSchema,
  signature: z.string(),
});

export const ZSetProfileImageMutationSchema = z.object({
  bytes: z.string().nullish(),
  teamId: z.number().min(1).nullable(),
  organisationId: z.string().nullable(),
});
