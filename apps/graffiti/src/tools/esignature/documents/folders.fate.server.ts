import { ZFolderTypeSchema } from "@graffiti/shared/types/folder-type.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { requireViewer } from "../../../server/fate/context";
import { fateType } from "../../../server/fate/define";
import { nullWhenNotFound } from "../../../server/fate/errors";
import { argsRecordId, parseArgsRecordId } from "../../../server/fate/team/args-record-id";
import { findFoldersInternal } from "./find-folders-internal.server";
import { getFolderBreadcrumbs } from "./get-folder-breadcrumbs.server";

export type FolderRecord = {
  id: string;
  name: string;
  userId: number;
  teamId: number | null;
  parentId: string | null;
  pinned: boolean;
  visibility: string;
  type: string;
  createdAt: string;
  updatedAt: string;
  /**
   * The counts and the direct subfolders (JSON text of folder rows) are left null on a breadcrumb.
   */
  documentCount: number | null;
  templateCount: number | null;
  subfolderCount: number | null;
  subfolders: string | null;
};

export const folderDataView = dataView<FolderRecord>("Folder")({
  id: true,
  name: true,
  userId: true,
  teamId: true,
  parentId: true,
  pinned: true,
  visibility: true,
  type: true,
  createdAt: true,
  updatedAt: true,
  documentCount: true,
  templateCount: true,
  subfolderCount: true,
  subfolders: true,
});

export type Folder = Entity<typeof folderDataView, "Folder">;

const ZTeamFoldersArgsSchema = z.object({
  teamId: z.number().int(),
  parentId: z.string().nullable().optional(),
  type: ZFolderTypeSchema.optional(),
});

/**
 * The folders of a team under one parent (or at the root, for a null parent), with the parent's breadcrumbs,
 * keyed by those arguments.
 */
export type TeamFoldersRecord = {
  id: string;
  type: string | null;
  folders: Array<FolderRecord>;
  breadcrumbs: Array<FolderRecord>;
};

export const teamFoldersDataView = dataView<TeamFoldersRecord>("TeamFolders")({
  id: true,
  type: true,
  folders: list(folderDataView),
  breadcrumbs: list(folderDataView),
});

export type TeamFolders = Entity<
  typeof teamFoldersDataView,
  "TeamFolders",
  {
    folders: Array<Folder>;
    breadcrumbs: Array<Folder>;
  }
>;

export const folderType = fateType<FolderRecord>({
  view: folderDataView,
  byIds: async () => [],
});

/**
 * Folders the viewer may see in a team they belong to, as `findFoldersInternal` decides; nothing for any other team.
 */
export const teamFoldersType = fateType<TeamFoldersRecord>({
  view: teamFoldersDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const records = await Promise.all(
      ids.map(async (id) => {
        const args = parseArgsRecordId(ZTeamFoldersArgsSchema, id);

        if (!args) {
          return null;
        }

        const { teamId, parentId, type } = args;

        const folders = await findFoldersInternal({
          userId: viewer.id,
          teamId,
          parentId,
          type,
        }).catch(nullWhenNotFound);

        if (!folders) {
          return null;
        }

        const breadcrumbs = parentId
          ? await getFolderBreadcrumbs({
              userId: viewer.id,
              teamId,
              folderId: parentId,
              type,
            })
          : [];

        return {
          id,
          type: type ?? null,
          folders: folders.map((folder) => ({
            ...toFolderRecord(folder),
            documentCount: folder._count.documents,
            templateCount: folder._count.templates,
            subfolderCount: folder._count.subfolders,
            subfolders: JSON.stringify(folder.subfolders),
          })),
          breadcrumbs: breadcrumbs.map(toFolderRecord),
        };
      }),
    );

    return records.filter((record) => record !== null);
  },
  root: {
    name: "teamFolders",
    id: (_ctx, args) => argsRecordId(ZTeamFoldersArgsSchema, args),
  },
});

const toFolderRecord = (folder: {
  id: string;
  name: string;
  userId: number;
  teamId: number | null;
  parentId: string | null;
  pinned: boolean;
  visibility: string;
  type: string;
  createdAt: Date;
  updatedAt: Date;
}): FolderRecord => ({
  id: folder.id,
  name: folder.name,
  userId: folder.userId,
  teamId: folder.teamId,
  parentId: folder.parentId,
  pinned: folder.pinned,
  visibility: folder.visibility,
  type: folder.type,
  createdAt: folder.createdAt.toISOString(),
  updatedAt: folder.updatedAt.toISOString(),
  documentCount: null,
  templateCount: null,
  subfolderCount: null,
  subfolders: null,
});

export default [folderType, teamFoldersType];
