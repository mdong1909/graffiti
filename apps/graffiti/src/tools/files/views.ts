import { view } from "react-fate";
import { z } from "zod";

import type { FiledDocument, FilesPage } from "../../server/fate/server";

export const FiledDocumentView = view<FiledDocument>()({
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

export const FiledDocumentListView = {
  items: {
    node: FiledDocumentView,
  },
} as const;

export const FilesPageView = view<FilesPage>()({
  id: true,
  documents: FiledDocumentListView,
  areas: true,
});

/** Every filed document of the viewer's team. */
export const filesRequest = () =>
  ({
    files: {
      view: FilesPageView,
    },
  }) as const;

const ZFiledFilesSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
  }),
);

export type FiledFile = z.infer<typeof ZFiledFilesSchema>[number];

/** A filed document as the page uses it. Days are `YYYY-MM-DD`. */
export type FiledContract = Pick<
  FiledDocument,
  | "id"
  | "name"
  | "description"
  | "vendor"
  | "area"
  | "signedOn"
  | "startsOn"
  | "endsOn"
  | "status"
  | "areDatesConfirmed"
  | "datesConfirmedBy"
  | "endedOn"
  | "endedBy"
  | "sourceId"
> & {
  files: ReadonlyArray<FiledFile>;
};

export const toFiledContract = <Record extends Omit<FiledContract, "files"> & { files: string }>(
  record: Record,
): FiledContract => ({
  ...record,
  files: ZFiledFilesSchema.parse(JSON.parse(record.files)),
});
