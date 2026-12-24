import { view } from "react-fate";

import type { FileRecord, FilesPage } from "../../server/fate/server";

export const FileView = view<FileRecord>()({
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
  envelopeId: true,
  envelopeStatus: true,
});

export const FileListView = {
  items: {
    node: FileView,
  },
} as const;

export const FilesPageView = view<FilesPage>()({
  id: true,
  files: FileListView,
  areas: true,
});

/** Every file of the viewer's team. */
export const filesRequest = () =>
  ({
    files: {
      view: FilesPageView,
    },
  }) as const;

/** A file as the page uses it. Days are `YYYY-MM-DD`. */
export type FileRow = Pick<FileRecord, Exclude<keyof FileRecord, "__typename">>;
