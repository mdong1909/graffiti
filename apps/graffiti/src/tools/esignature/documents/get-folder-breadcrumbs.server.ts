import type { TFolderType } from "@graffiti/shared/types/folder-type.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { folders } from "../../../../db/schema/index";
import { getTeamById } from "../../../server/team/get-team";

export interface GetFolderBreadcrumbsOptions {
  userId: number;
  teamId: number;
  folderId: string;
  type?: TFolderType;
}

export const getFolderBreadcrumbs = async ({
  userId,
  teamId,
  folderId,
  type,
}: GetFolderBreadcrumbsOptions) => {
  const team = await getTeamById({ userId, teamId });

  const whereClause = (folderId: string) =>
    and(
      eq(folders.id, folderId),
      type ? eq(folders.type, type) : undefined,
      eq(folders.teamId, team.id),
    );

  const breadcrumbs = [];
  const currentFolderId = folderId;

  const currentFolder = await db.query.folders.findFirst({
    where: whereClause(currentFolderId),
  });

  if (!currentFolder) {
    return [];
  }

  breadcrumbs.push(currentFolder);

  while (currentFolder?.parentId) {
    const parentFolder = await db.query.folders.findFirst({
      where: whereClause(currentFolder.parentId),
    });

    if (!parentFolder) {
      break;
    }

    breadcrumbs.unshift(parentFolder);
    currentFolder.parentId = parentFolder.parentId;
  }

  return breadcrumbs;
};
