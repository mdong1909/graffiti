import { z } from 'zod';

import { ADMIN_TAG_DESCRIPTION_MAX_LENGTH } from '../../constants/admin-tags';
import { ZAdminTagTypeSchema } from '../admin-tags';
import { ZFindSearchParamsSchema } from '../search-params';

export const ZAdminTagDataSchema = z.object({
  type: ZAdminTagTypeSchema,
  description: z.string().trim().min(1, { message: 'Add a description' }).max(ADMIN_TAG_DESCRIPTION_MAX_LENGTH),
});

export type TAdminTagData = z.infer<typeof ZAdminTagDataSchema>;

export const ZCreateAdminTagInputSchema = ZAdminTagDataSchema.extend({
  userId: z.number().optional(),
  organisationId: z.string().optional(),
}).refine(
  (data) => {
    const hasUserId = data.userId !== undefined;
    const hasOrganisationId = data.organisationId !== undefined;

    // A tag can't belong to both a user and an organisation.
    if (hasUserId && hasOrganisationId) {
      return false;
    }

    // A tag has to belong to one of them.
    if (!hasUserId && !hasOrganisationId) {
      return false;
    }

    return true;
  },
  {
    message: 'Exactly one of user or organisation is required',
  },
);

export type TCreateAdminTagInput = z.infer<typeof ZCreateAdminTagInputSchema>;

export const ZUpdateAdminTagInputSchema = z.object({
  tagId: z.string(),
  data: ZAdminTagDataSchema.partial(),
});

export type TUpdateAdminTagInput = z.infer<typeof ZUpdateAdminTagInputSchema>;

export const ZDeleteAdminTagInputSchema = z.object({
  tagId: z.string(),
});

export const ZAdminTagSubjectTypeSchema = z.enum(['user', 'organisation']);

/**
 * A tag added by an admin or by a rule. Tags whose admin and rule have both since been deleted match
 * neither.
 */
export const ZAdminTagSourceSchema = z.enum(['admin', 'rule']);

export const ZAdminTagOrderByColumnSchema = z.enum(['createdAt', 'updatedAt']);

export type TAdminTagOrderByColumn = z.infer<typeof ZAdminTagOrderByColumnSchema>;

export const ZAdminTagOrderByDirectionSchema = z.enum(['asc', 'desc']);

const ZFindAdminTagsInputSchema = ZFindSearchParamsSchema.extend({
  type: ZAdminTagTypeSchema.optional(),
  subjectType: ZAdminTagSubjectTypeSchema.optional(),
  source: ZAdminTagSourceSchema.optional(),
  orderByColumn: ZAdminTagOrderByColumnSchema.default('createdAt'),
  orderByDirection: ZAdminTagOrderByDirectionSchema.default('desc'),
});

export type TFindAdminTagsInput = z.infer<typeof ZFindAdminTagsInputSchema>;

/**
 * Whose tags to list: one user's or one organisation's.
 */
export const ZAdminTagSubjectSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('user'),
    userId: z.number(),
  }),
  z.object({
    type: z.literal('organisation'),
    organisationId: z.string(),
  }),
]);

export type TAdminTagSubject = z.infer<typeof ZAdminTagSubjectSchema>;
