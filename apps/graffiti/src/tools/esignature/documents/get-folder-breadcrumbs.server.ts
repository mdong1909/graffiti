import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { DocumentVisibility } from "@graffiti/shared/types/document-visibility.ts";
import type { TFolderType } from "@graffiti/shared/types/folder-type.ts";
import { and, eq, inArray, or } from "drizzle-orm";
import { match } from "ts-pattern";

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

  const visibilityFilters = match(team.currentTeamRole)
    .with(TeamMemberRole.ADMIN, () =>
      inArray(folders.visibility, [
        DocumentVisibility.EVERYONE,
        DocumentVisibility.MANAGER_AND_ABOVE,
        DocumentVisibility.ADMIN,
      ]),
    )
    .with(TeamMemberRole.MANAGER, () =>
      inArray(folders.visibility, [
        DocumentVisibility.EVERYONE,
        DocumentVisibility.MANAGER_AND_ABOVE,
      ]),
    )
    .otherwise(() => eq(folders.visibility, DocumentVisibility.EVERYONE));

  const whereClause = (folderId: string) =>
    and(
      eq(folders.id, folderId),
      type ? eq(folders.type, type) : undefined,
      or(
        and(eq(folders.teamId, teamId), visibilityFilters),
        and(eq(folders.userId, userId), eq(folders.teamId, teamId)),
      ),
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
