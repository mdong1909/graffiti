import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { fateType } from "../../server/fate/define";
import type { ContractStatus } from "./contract-status";
import { findAreaNames, findFiledDocuments } from "./find-filed-documents.server";
import type { FiledDocumentDetails } from "./find-filed-documents.server";

type FiledDocumentRecord = Omit<FiledDocumentDetails, "files"> & {
  status: ContractStatus;
  /** Its PDFs in order (`FiledFile`), as JSON. */
  files: string;
};

/** Days are `YYYY-MM-DD`, in the estate's time zone. */
export const filedDocumentDataView = dataView<FiledDocumentRecord>("FiledDocument")({
  id: true,
  name: true,
  description: true,
  vendor: true,
  area: true,
  signedOn: true,
  startsOn: true,
  endsOn: true,
  status: true,
  areDatesConfirmed: true,
  datesConfirmedBy: true,
  endedOn: true,
  endedBy: true,
  sourceId: true,
  files: true,
});

export type FiledDocument = Entity<typeof filedDocumentDataView, "FiledDocument">;

type FilesPageRecord = {
  /** The team's id. */
  id: string;
  documents: Array<FiledDocumentRecord>;
  areas: Array<string>;
};

export const filesPageDataView = dataView<FilesPageRecord>("FilesPage")({
  id: true,
  documents: list(filedDocumentDataView),
  areas: true,
});

export type FilesPage = Entity<
  typeof filesPageDataView,
  "FilesPage",
  { documents: Array<FiledDocument> }
>;

const toRecord = ({ files, ...document }: FiledDocumentDetails): FiledDocumentRecord => ({
  ...document,
  files: JSON.stringify(files),
});

export const findFiledDocumentRecords = async (teamId: number, ids?: ReadonlyArray<string>) => {
  const documents = await findFiledDocuments({
    teamId,
    ids,
    now: new Date(),
  });

  return documents.map(toRecord);
};

export const filedDocumentType = fateType<FiledDocumentRecord>({
  view: filedDocumentDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    return membership ? await findFiledDocumentRecords(membership.teamId, ids) : [];
  },
});

/** Every filed document of the viewer's team at once: an estate signs few enough to search and sort in the browser. */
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
        documents: await findFiledDocumentRecords(teamId),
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

export default [filedDocumentType, filesPageType];
