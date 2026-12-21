import type { AdminRule as AdminRuleRow } from '@graffiti/db/types';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { createAdminRule } from '@graffiti/lib/server-only/admin/create-admin-rule';
import { createAdminTag } from '@graffiti/lib/server-only/admin/create-admin-tag';
import { deleteAdminRule } from '@graffiti/lib/server-only/admin/delete-admin-rule';
import { deleteAdminTag } from '@graffiti/lib/server-only/admin/delete-admin-tag';
import { getAdminRuleListItems } from '@graffiti/lib/server-only/admin/get-admin-rules';
import { getAdminTagsByIds } from '@graffiti/lib/server-only/admin/get-admin-tags';
import { reorderAdminRules } from '@graffiti/lib/server-only/admin/reorder-admin-rules';
import { updateAdminRule } from '@graffiti/lib/server-only/admin/update-admin-rule';
import { updateAdminTag } from '@graffiti/lib/server-only/admin/update-admin-tag';
import {
  ZCreateAdminRuleInputSchema,
  ZDeleteAdminRuleInputSchema,
  ZReorderAdminRulesInputSchema,
  ZUpdateAdminRuleInputSchema,
} from '@graffiti/lib/types/admin/rules';
import {
  ZCreateAdminTagInputSchema,
  ZDeleteAdminTagInputSchema,
  ZUpdateAdminTagInputSchema,
} from '@graffiti/lib/types/admin/tags';

import type { FateContext } from '../../context';
import { readRecord } from '../../define';
import type { FateSelection } from '../../define';
import { adminMutation } from '../guard';
import { adminResultDataView } from '../result';
import { adminRuleDataView, toAdminRuleRecord } from './rule-types';
import { adminTagDataView, toAdminTagRecord } from './tag-types';

export const adminRuleMutations = {
  'adminRule.create': adminMutation({
    type: 'AdminRule',
    input: ZCreateAdminRuleInputSchema,
    resolve: async ({ ctx, input, selection }) => await readRule(ctx, await createAdminRule(input), selection),
  }),

  'adminRule.update': adminMutation({
    type: 'AdminRule',
    input: ZUpdateAdminRuleInputSchema,
    resolve: async ({ ctx, input, selection }) => await readRule(ctx, await updateAdminRule(input), selection),
  }),

  'adminRule.delete': adminMutation({
    type: 'AdminResult',
    input: ZDeleteAdminRuleInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { ruleId } = input;

      await deleteAdminRule({
        ruleId,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: ruleId,
        },
        selection,
      );
    },
  }),

  'adminRule.reorder': adminMutation({
    type: 'AdminResult',
    input: ZReorderAdminRulesInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { ruleIds } = input;

      await reorderAdminRules({
        ruleIds,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: 'all',
        },
        selection,
      );
    },
  }),

  'adminTag.create': adminMutation({
    type: 'AdminTag',
    input: ZCreateAdminTagInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { userId, organisationId, type, description } = input;

      const tag = await createAdminTag({
        userId,
        organisationId,
        type,
        description,
        createdByUserId: viewer.id,
      });

      return await readTag(ctx, tag.id, selection);
    },
  }),

  'adminTag.update': adminMutation({
    type: 'AdminTag',
    input: ZUpdateAdminTagInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const tag = await updateAdminTag(input);

      return await readTag(ctx, tag.id, selection);
    },
  }),

  'adminTag.delete': adminMutation({
    type: 'AdminResult',
    input: ZDeleteAdminTagInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { tagId } = input;

      await deleteAdminTag({
        tagId,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: tagId,
        },
        selection,
      );
    },
  }),
};

const readRule = async (ctx: FateContext, rule: AdminRuleRow, selection: FateSelection) => {
  const [ruleListItem] = await getAdminRuleListItems([rule]);

  return await readRecord(ctx, adminRuleDataView, toAdminRuleRecord(ruleListItem), selection);
};

const readTag = async (ctx: FateContext, tagId: string, selection: FateSelection) => {
  const [tag] = await getAdminTagsByIds([tagId]);

  if (!tag) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Tag not found' });
  }

  return await readRecord(ctx, adminTagDataView, toAdminTagRecord(tag), selection);
};
