import { ZAdminRuleModeSchema, ZAdminRuleTriggerSchema } from '@graffiti/lib/types/admin-rules';
import { ZAdminTagTypeSchema } from '@graffiti/lib/types/admin-tags';
import { ZAdminRuleMatchPeriodSchema } from '@graffiti/lib/types/admin/rules';
import {
  ZAdminTagOrderByColumnSchema,
  ZAdminTagOrderByDirectionSchema,
  ZAdminTagSourceSchema,
  ZAdminTagSubjectSchema,
  ZAdminTagSubjectTypeSchema,
} from '@graffiti/lib/types/admin/tags';
import type { TAdminTagSubject } from '@graffiti/lib/types/admin/tags';
import { z } from 'zod';

import { createPageId } from '../page-id';

const ZPageSchema = z.number().int().min(1).catch(1);

const ZPerPageSchema = z.number().int().min(1).max(100).catch(20);

const ZQuerySchema = z.string().optional().catch(undefined);

/**
 * A page of rule matches, by the filters the events table and a rule's page use.
 */
export const adminRuleMatchesPageId = createPageId(
  z.object({
    query: ZQuerySchema,
    ruleId: z.string().optional().catch(undefined),
    trigger: ZAdminRuleTriggerSchema.optional().catch(undefined),
    mode: ZAdminRuleModeSchema.optional().catch(undefined),
    period: ZAdminRuleMatchPeriodSchema.optional().catch(undefined),
    blockedOnly: z.boolean().optional().catch(undefined),
    page: ZPageSchema,
    perPage: ZPerPageSchema,
  }),
);

/**
 * A page of the tags table, by its filters and sort.
 */
export const adminTagsPageId = createPageId(
  z.object({
    query: ZQuerySchema,
    type: ZAdminTagTypeSchema.optional().catch(undefined),
    subjectType: ZAdminTagSubjectTypeSchema.optional().catch(undefined),
    source: ZAdminTagSourceSchema.optional().catch(undefined),
    orderByColumn: ZAdminTagOrderByColumnSchema.catch('createdAt'),
    orderByDirection: ZAdminTagOrderByDirectionSchema.catch('desc'),
    page: ZPageSchema,
    perPage: ZPerPageSchema,
  }),
);

/**
 * The id of one user's or one organisation's tag list: `user:<id>` or `organisation:<id>`.
 */
export const adminSubjectTagsId = (args: unknown): string | null => {
  const subject = ZAdminTagSubjectSchema.safeParse(args);

  if (!subject.success) {
    return null;
  }

  return subject.data.type === 'user' ? `user:${subject.data.userId}` : `organisation:${subject.data.organisationId}`;
};

export const parseAdminSubjectTagsId = (id: string): TAdminTagSubject | null => {
  const separator = id.indexOf(':');
  const type = id.slice(0, separator);
  const subjectId = id.slice(separator + 1);

  if (separator === -1 || subjectId === '') {
    return null;
  }

  if (type === 'user') {
    const userId = Number(subjectId);

    return Number.isInteger(userId)
      ? {
          type,
          userId,
        }
      : null;
  }

  if (type === 'organisation') {
    return {
      type,
      organisationId: subjectId,
    };
  }

  return null;
};
