import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { findAreaNames, findFiles } from "./find-files.server";
import type { FileDetailsRecord } from "./find-files.server";

/** Days are `YYYY-MM-DD`, in the estate's time zone. */
export const fileDataView = dataView<FileDetailsRecord>("File")({
  id: true,
  name: true,
  description: true,
  vendor: true,
  area: true,
  addedOn: true,
  addedBy: true,
  signedOn: true,
  startsOn: true,
  endsOn: true,
  status: true,
  areDatesConfirmed: true,
  datesConfirmedBy: true,
  endedOn: true,
  endedBy: true,
  deletedOn: true,
  deletedBy: true,
  goneOn: true,
  canDelete: true,
  pdfId: true,
  hasPreview: true,
  daysLeft: true,
  envelopeId: true,
  envelopeStatus: true,
  earlierEnvelopeIds: true,
  signedCount: true,
  signerCount: true,
  isYourTurn: true,
  hasSignerLeft: true,
  signers: true,
});

export type FileRecord = Entity<typeof fileDataView, "File">;

type FilesPageRecord = {
  /** The team's id. */
  id: string;
  files: Array<FileDetailsRecord>;
  areas: Array<string>;
};

export const filesPageDataView = dataView<FilesPageRecord>("FilesPage")({
  id: true,
  files: list(fileDataView),
  areas: true,
});

export type FilesPage = Entity<typeof filesPageDataView, "FilesPage", { files: Array<FileRecord> }>;

/** The viewer's files, with the ones in the trash that they may put back. */
export const findFileRecords = async (ctx: FateContext, ids?: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  if (!ctx.viewer || !membership) {
    return [];
  }

  return await findFiles({
    teamId: membership.teamId,
    viewer: {
      id: ctx.viewer.id,
      canManage: hasPermission(membership.role, "files.manage"),
      canSend: hasPermission(membership.role, "esignature.send"),
    },
    ids,
    now: new Date(),
  });
};

export const fileType = fateType<FileDetailsRecord>({
  view: fileDataView,
  byIds: async ({ ctx, ids }) => await findFileRecords(ctx, ids),
});

/** Every file of the viewer's team at once: an estate has few enough so far to search and sort in the browser. */
export const filesPageType = fateType<FilesPageRecord>({
  view: filesPageDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    if (!membership || !ids.includes(String(membership.teamId))) {
      return [];
    }

    const { teamId } = membership;

    return [
      {
        id: String(teamId),
        files: await findFileRecords(ctx),
        areas: await findAreaNames(teamId),
      },
    ];
  },
  root: {
    name: "files",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.teamId) : null;
    },
  },
});

export default [fileType, filesPageType];
