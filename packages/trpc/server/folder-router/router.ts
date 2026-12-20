import { findFoldersInternal } from '@graffiti/lib/server-only/folder/find-folders-internal';
import { getFolderBreadcrumbs } from '@graffiti/lib/server-only/folder/get-folder-breadcrumbs';

import { authenticatedProcedure, router } from '../trpc';
import { ZFindFoldersInternalRequestSchema, ZFindFoldersInternalResponseSchema } from './schema';

export const folderRouter = router({
  /**
   * @private
   */
  findFoldersInternal: authenticatedProcedure
    .input(ZFindFoldersInternalRequestSchema)
    .output(ZFindFoldersInternalResponseSchema)
    .query(async ({ input, ctx }) => {
      const { teamId, user } = ctx;
      const { parentId, type } = input;

      ctx.logger.info({
        input: {
          parentId,
          type,
        },
      });

      const folders = await findFoldersInternal({
        userId: user.id,
        teamId,
        parentId,
        type,
      });

      const breadcrumbs = parentId
        ? await getFolderBreadcrumbs({
            userId: user.id,
            teamId,
            folderId: parentId,
            type,
          })
        : [];

      return {
        data: folders,
        breadcrumbs,
        type,
      };
    }),
});
