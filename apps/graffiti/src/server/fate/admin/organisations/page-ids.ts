import { z } from 'zod';

import { createPageId } from '../page-id';

const ZPagingSchema = z.object({
  query: z.string().optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
  perPage: z.number().int().min(1).max(100).optional().catch(undefined),
});

export const adminOrganisationsPageId = createPageId(
  ZPagingSchema.extend({
    ownerUserId: z.number().int().optional().catch(undefined),
    memberUserId: z.number().int().optional().catch(undefined),
  }),
);

export const organisationStatsPageId = createPageId(
  ZPagingSchema.extend({
    period: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional()
      .catch(undefined),
    claimId: z.string().optional().catch(undefined),
    orderByColumn: z
      .enum(['documentCount', 'emailCount', 'apiCount', 'emailReports', 'teamCount', 'totalCount'])
      .optional()
      .catch(undefined),
    orderByDirection: z.enum(['asc', 'desc']).catch('desc'),
  }),
);

export const subscriptionClaimsPageId = createPageId(ZPagingSchema);
