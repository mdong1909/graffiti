import { TEAM_DOCUMENT_VISIBILITY_MAP } from "@graffiti/shared/constants/teams.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TFolderType } from "@graffiti/shared/types/folder-type.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, folders } from "../../../../db/schema/index";
import { getTeamById } from "../../../server/team/get-team";

export interface FindFoldersInternalOptions {
  userId: number;
  teamId: number;
  parentId?: string | null;
  type?: TFolderType;
}

export const findFoldersInternal = async ({
  userId,
  teamId,
  parentId,
  type,
}: FindFoldersInternalOptions) => {
  const team = await getTeamById({ userId, teamId });

  const visibilityFilter = inArray(
    folders.visibility,
    TEAM_DOCUMENT_VISIBILITY_MAP[team.currentTeamRole],
  );

  // An undefined parent ID does not filter, while null selects the root folders.
  const parentFilter =
    parentId === undefined
      ? undefined
      : parentId === null
        ? isNull(folders.parentId)
        : eq(folders.parentId, parentId);

  const whereClause = and(
    parentFilter,
    or(
      and(eq(folders.teamId, teamId), visibilityFilter),
      and(eq(folders.userId, userId), eq(folders.teamId, teamId)),
    ),
  );

  try {
    const foundFolders = await db.query.folders.findMany({
      where: and(whereClause, type ? eq(folders.type, type) : undefined),
      orderBy: [desc(folders.pinned), desc(folders.createdAt)],
    });

    const foldersWithDetails = await Promise.all(
      foundFolders.map(async (folder) => {
        try {
          const [subfolders, documentCount, templateCount, subfolderCount] = await Promise.all([
            db.query.folders.findMany({
              where: and(
                eq(folders.parentId, folder.id),
                eq(folders.teamId, teamId),
                visibilityFilter,
              ),
              orderBy: desc(folders.createdAt),
            }),
            db.$count(
              envelopes,
              and(
                eq(envelopes.type, EnvelopeType.DOCUMENT),
                eq(envelopes.folderId, folder.id),
                isNull(envelopes.deletedAt),
              ),
            ),
            db.$count(
              envelopes,
              and(
                eq(envelopes.type, EnvelopeType.TEMPLATE),
                eq(envelopes.folderId, folder.id),
                isNull(envelopes.deletedAt),
              ),
            ),
            db.$count(
              folders,
              and(eq(folders.parentId, folder.id), eq(folders.teamId, teamId), visibilityFilter),
            ),
          ]);

          const subfoldersWithEmptySubfolders = subfolders.map((subfolder) => ({
            ...subfolder,
            subfolders: [],
            _count: {
              documents: 0,
              templates: 0,
              subfolders: 0,
            },
          }));

          return {
            ...folder,
            subfolders: subfoldersWithEmptySubfolders,
            _count: {
              documents: documentCount,
              templates: templateCount,
              subfolders: subfolderCount,
            },
          };
        } catch (error) {
          logger.error({ folderId: folder.id, err: error }, "Error processing folder");
          throw error;
        }
      }),
    );

    return foldersWithDetails;
  } catch (error) {
    logger.error({ err: error }, "Error in findFolders");
    throw error;
  }
};
