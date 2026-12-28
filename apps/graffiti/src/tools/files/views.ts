import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type {
  TagOverview,
  CategoryRecord,
  FileCopy,
  FileRecord,
  FileSearch,
  FilesPage,
} from "../../server/fate/server";

export const FileView = view<FileRecord>()({
  id: true,
  name: true,
  description: true,
  broker: true,
  brokerId: true,
  filingPattern: true,
  hasAiDescription: true,
  example: true,
  vendor: true,
  vendorId: true,
  categories: true,
  unsureCategories: true,
  areCategoriesChecked: true,
  addedOn: true,
  addedBy: true,
  signedOn: true,
  deletedOn: true,
  deletedBy: true,
  goneOn: true,
  canDelete: true,
  pdfId: true,
  isPdf: true,
  isPhoto: true,
  hasPreview: true,
  envelopeId: true,
  envelopeStatus: true,
  earlierEnvelopeIds: true,
  tenderId: true,
  lockedUntil: true,
  signedCount: true,
  signerCount: true,
  isYourTurn: true,
  signers: true,
  issues: true,
  activity: true,
});

/** What a post shows of a file, and what its panel opens on before the rest is in. */
export const BriefFileView = view<FileRecord>()({
  id: true,
  name: true,
  vendor: true,
  vendorId: true,
  addedBy: true,
  addedOn: true,
  signedOn: true,
  deletedOn: true,
  pdfId: true,
  isPdf: true,
  isPhoto: true,
  hasPreview: true,
  envelopeId: true,
  envelopeStatus: true,
  earlierEnvelopeIds: true,
  tenderId: true,
  lockedUntil: true,
});

export const FileListView = {
  items: {
    node: FileView,
  },
} as const;

export const CategoryView = view<CategoryRecord>()({
  id: true,
  name: true,
  description: true,
  aliases: true,
  filingRules: true,
  rulesEnabled: true,
  color: true,
});

export const CategoryListView = {
  items: {
    node: CategoryView,
  },
} as const;

export const FilesPageView = view<FilesPage>()({
  id: true,
  files: FileListView,
  categories: CategoryListView,
});

/** Every file of the viewer's team, and the categories they can be in. */
export const filesRequest = () =>
  ({
    files: {
      view: FilesPageView,
    },
  }) as const;

export const filesPageRequests = definePageRequests(() => ({
  files: filesRequest(),
}));

export const CategoriesPageView = view<FilesPage>()({
  id: true,
  categories: CategoryListView,
});

/** Only the categories, for a page without the files. */
const categoriesRequest = () =>
  ({
    files: {
      view: CategoriesPageView,
    },
  }) as const;

export const VendorNamesPageView = view<FilesPage>()({
  id: true,
  vendorNames: true,
});

/** Only the vendors there are to pick from. */
export const vendorNamesRequest = () =>
  ({
    files: {
      view: VendorNamesPageView,
    },
  }) as const;

/** One file, and the categories it can be put in, for its panel on a page without the rest. */
export const openFileRequest = (id: string) =>
  ({
    file: {
      args: {
        id,
      },
      view: FileView,
    },
    ...categoriesRequest(),
  }) as const;

/** Enough of one file to recognise it by. */
export const briefFileRequest = (id: string) =>
  ({
    file: {
      args: {
        id,
      },
      view: BriefFileView,
    },
  }) as const;

export const FileSearchView = view<FileSearch>()({
  id: true,
  fileIds: true,
});

/** The viewer's files that match what was typed. */
export const fileSearchRequest = (query: string) =>
  ({
    fileSearch: {
      args: {
        query,
      },
      view: FileSearchView,
    },
  }) as const;

export const FileCopyView = view<FileCopy>()({
  id: true,
  fileId: true,
  name: true,
});

/** The file that one with this SHA-256 would be a copy of. */
export const fileCopyRequest = (sha256: string) =>
  ({
    fileCopy: {
      args: {
        sha256,
      },
      view: FileCopyView,
    },
  }) as const;

/** A file as the page uses it. Days are `YYYY-MM-DD`. */
export type FileRow = Pick<FileRecord, Exclude<keyof FileRecord, "__typename">>;

/** What search looks through. */
export type SearchedFile = Pick<
  FileRow,
  | "name"
  | "description"
  | "vendor"
  | "categories"
  | "envelopeStatus"
  | "signedCount"
  | "signerCount"
  | "addedBy"
  | "addedOn"
  | "signedOn"
  | "signers"
>;

export type CategoryRow = Pick<CategoryRecord, Exclude<keyof CategoryRecord, "__typename">>;

export type BriefFileRow = Pick<
  FileRow,
  | "id"
  | "name"
  | "vendor"
  | "vendorId"
  | "addedBy"
  | "addedOn"
  | "signedOn"
  | "deletedOn"
  | "pdfId"
  | "isPdf"
  | "isPhoto"
  | "hasPreview"
  | "envelopeId"
  | "envelopeStatus"
  | "earlierEnvelopeIds"
  | "tenderId"
  | "lockedUntil"
>;

export const TagOverviewView = view<TagOverview>()({
  id: true,
  usage: true,
  proposals: true,
  canMerge: true,
  reviewed: true,
  compared: true,
  agreed: true,
});
export const tagSettingsRequest = () =>
  ({ ...categoriesRequest(), tagOverview: { view: TagOverviewView } }) as const;
