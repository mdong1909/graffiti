import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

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
  pdfId: true,
  envelopeId: true,
  envelopeStatus: true,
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

export const findFileRecords = async (teamId: number, ids?: ReadonlyArray<string>) =>
  await findFiles({
    teamId,
    ids,
    now: new Date(),
  });

export const fileType = fateType<FileDetailsRecord>({
  view: fileDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    return membership ? await findFileRecords(membership.teamId, ids) : [];
  },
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
        files: await findFileRecords(teamId),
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
