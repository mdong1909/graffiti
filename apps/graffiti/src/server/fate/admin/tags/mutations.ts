import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { createAdminTag } from '@graffiti/lib/server-only/admin/create-admin-tag';
import { deleteAdminTag } from '@graffiti/lib/server-only/admin/delete-admin-tag';
import { getAdminTagsByIds } from '@graffiti/lib/server-only/admin/get-admin-tags';
import { updateAdminTag } from '@graffiti/lib/server-only/admin/update-admin-tag';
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
import { adminTagDataView, toAdminTagRecord } from './tag-types';

export const adminTagMutations = {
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

const readTag = async (ctx: FateContext, tagId: string, selection: FateSelection) => {
  const [tag] = await getAdminTagsByIds([tagId]);

  if (!tag) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Tag not found' });
  }

  return await readRecord(ctx, adminTagDataView, toAdminTagRecord(tag), selection);
};
