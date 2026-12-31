import {
  hasPermission,
  hasSomePermission,
  SEE_ISSUES,
  UPLOAD_FILES,
} from "@graffiti/shared/constants/permissions.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { findActivity } from "../../server/events/find-activity";
import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { findVendorChoices } from "../vendors/find-or-create-vendor.server";
import { findCategories } from "./categories.server";
import type { CategoryDetails } from "./categories.server";
import { filesEvents } from "./events";
import { findFilesEmail } from "./find-files-email.server";
import { findBriefFiles, findFiles } from "./find-files.server";
import type { BriefFile } from "./find-files.server";
import { tagOverview } from "./tag-overview.server";

/** Days are `YYYY-MM-DD`, in the estate's time zone. */
export const fileDataView = dataView<FileDetailsRecord>("File")({
  id: true,
  name: true,
  description: true,
  broker: true,
  brokerId: true,
  filingPattern: true,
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

export type FileRecord = Entity<typeof fileDataView, "File">;

/** What files can be about, from the estate's own list. */
export const categoryDataView = dataView<CategoryDetails>("Category")({
  id: true,
  name: true,
  description: true,
  aliases: true,
  filingRules: true,
  rulesEnabled: true,
  color: true,
});

export type CategoryRecord = Entity<typeof categoryDataView, "Category">;

// fate's generated client imports each type by its data view's name.
export type { CategoryRecord as Category, FileRecord as File };

type FilesPageRecord = {
  /** The team's id. */
  id: string;
  files: Array<FileDetailsRecord>;
  categories: Array<CategoryDetails>;
  /** The vendors there are to pick from. */
  vendorNames: Array<string>;
  /** Where to forward an email to add its files. Null for someone who can't add any, or when there's no address. */
  filesEmail: string | null;
};

export const filesPageDataView = dataView<FilesPageRecord>("FilesPage")({
  id: true,
  files: list(fileDataView),
  categories: list(categoryDataView),
  vendorNames: true,
  filesEmail: true,
});

export type FilesPage = Entity<
  typeof filesPageDataView,
  "FilesPage",
  { files: Array<FileRecord>; categories: Array<CategoryRecord> }
>;

/** The viewer's files, with the ones in the trash that they may put back. */
export const findFileRecords = async (ctx: FateContext, ids?: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  if (!ctx.viewer || !membership) {
    return [];
  }

  const { estateId } = membership;
  const files = await findFiles({
    member: membership,
    viewer: {
      id: ctx.viewer.id,
      canManage: hasPermission(membership, "files.manage"),
      canSeeIssues: hasSomePermission(membership, SEE_ISSUES),
    },
    ids,
    now: new Date(),
  });
  // It names vendors and people, and who asked whom to sign.
  const activity = hasPermission(membership, "files.view")
    ? await findActivity({
        estateId,
        thingType: filesEvents.thingType,
        thingIds: files.map(({ id }) => id),
      })
    : new Map<string, never>();

  return files.map((file) => ({
    ...file,
    /** What has happened to it, the latest last. */
    activity: activity.get(file.id) ?? [],
  }));
};

type FileDetailsRecord = Awaited<ReturnType<typeof findFileRecords>>[number];

const BRIEF_FIELDS: Record<keyof BriefFile, true> = {
  brokerId: true,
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
};

/** The files a post links to. Those of `fields` alone are filled in when they are all `BriefFileView` has. */
export const findLinkedFileRecords = async (
  ctx: FateContext,
  { ids, fields }: { ids: ReadonlyArray<string>; fields: ReadonlyArray<string> },
): Promise<Array<FileDetailsRecord>> => {
  if (fields.some((field) => !(field in BRIEF_FIELDS))) {
    return await findFileRecords(ctx, ids);
  }

  const membership = await ctx.getMembership();

  if (!ctx.viewer || !membership) {
    return [];
  }

  const files = await findBriefFiles({
    member: membership,
    viewer: {
      id: ctx.viewer.id,
      canManage: hasPermission(membership, "files.manage"),
    },
    ids,
    now: new Date(),
  });

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- fate reads only the selected fields, and these are all of them.
  return files as Array<FileDetailsRecord>;
};

export const fileType = fateType<FileDetailsRecord>({
  view: fileDataView,
  byIds: async ({ ctx, ids }) => await findFileRecords(ctx, ids),
  root: {
    name: "file",
    id: (_ctx, args) => (typeof args?.id === "string" ? args.id : null),
  },
});

export const findCategoryRecords = async (ctx: FateContext, ids: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  return membership ? await findCategories(membership.estateId, ids) : [];
};

export const categoryType = fateType<CategoryDetails>({
  view: categoryDataView,
  byIds: async ({ ctx, ids }) => await findCategoryRecords(ctx, ids),
});

/** Every file the viewer may see at once: an estate has few enough so far to search and sort in the browser. */
export const filesPageType = fateType<FilesPageRecord>({
  view: filesPageDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const membership = await ctx.getMembership();

    if (!membership || !ids.includes(String(membership.estateId))) {
      return [];
    }

    const { estateId } = membership;
    const seesAll = hasPermission(membership, "files.view");
    const [files, categories, vendorChoices, filesEmail] = await Promise.all([
      plan.root.relations.has("files") ? findFileRecords(ctx) : [],
      seesAll ? findCategories(estateId) : [],
      seesAll ? findVendorChoices(estateId) : [],
      hasSomePermission(membership, UPLOAD_FILES) ? findFilesEmail(estateId) : null,
    ]);

    return [
      {
        id: String(estateId),
        files,
        categories,
        vendorNames: vendorChoices.map(({ name }) => name),
        filesEmail,
      },
    ];
  },
  root: {
    name: "files",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.estateId) : null;
    },
  },
});

type Overview = Awaited<ReturnType<typeof tagOverview>>;
const overviewView = dataView<Overview>("TagOverview")({
  id: true,
  usage: true,
  proposals: true,
  canMerge: true,
  reviewed: true,
  compared: true,
  agreed: true,
});
export type TagOverview = Entity<typeof overviewView, "TagOverview">;
const overviewType = fateType<Overview>({
  view: overviewView,
  byIds: async ({ ctx, ids }) => {
    const reader = await ctx.getMembership();
    if (
      !reader ||
      !hasPermission(reader, "files.manage") ||
      !ids.includes(String(reader.estateId))
    ) {
      return [];
    }
    return [await tagOverview(reader)];
  },
  root: {
    name: "tagOverview",
    id: async (ctx) => {
      const membership = await ctx.getMembership();
      return membership ? String(membership.estateId) : null;
    },
  },
});
export default [fileType, categoryType, filesPageType, overviewType];
