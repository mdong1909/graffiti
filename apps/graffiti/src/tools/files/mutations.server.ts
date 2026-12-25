import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import { createCategory, setFileCategories, updateCategory } from "./categories.server";
import { confirmFileDates, endFile, updateFile } from "./change-file.server";
import {
  categoryDataView,
  fileDataView,
  findCategoryRecords,
  findFileRecords,
} from "./fate.server";
import {
  ZConfirmFileDatesSchema,
  ZCreateCategoryInputSchema,
  ZFileIdSchema,
  ZSetFileCategoriesInputSchema,
  ZUpdateCategoryInputSchema,
  ZUpdateFileSchema,
} from "./schema";
import { restoreFile, trashFile } from "./trash.server";

export const filesMutations = {
  "file.update": viewerMutation({
    type: "File",
    input: ZUpdateFileSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateFile(viewer.id, input);

      return await readFileRecord(ctx, input.id, selection);
    },
  }),

  "file.confirmDates": viewerMutation({
    type: "File",
    input: ZConfirmFileDatesSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await confirmFileDates(viewer.id, input);

      return await readFileRecord(ctx, input.id, selection);
    },
  }),

  "file.setCategories": viewerMutation({
    type: "File",
    input: ZSetFileCategoriesInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await setFileCategories(viewer.id, input);

      return await readFileRecord(ctx, input.id, selection);
    },
  }),

  "category.create": viewerMutation({
    type: "Category",
    input: ZCreateCategoryInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const id = await createCategory(viewer.id, input);

      return await readCategoryRecord(ctx, id, selection);
    },
  }),

  "category.update": viewerMutation({
    type: "Category",
    input: ZUpdateCategoryInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateCategory(viewer.id, input);

      return await readCategoryRecord(ctx, input.id, selection);
    },
  }),

  "file.end": viewerMutation({
    type: "File",
    input: ZFileIdSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await endFile(viewer.id, input.id);

      return await readFileRecord(ctx, input.id, selection);
    },
  }),

  "file.trash": viewerMutation({
    type: "File",
    input: ZFileIdSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await trashFile(viewer.id, input.id);

      return await readFileRecord(ctx, input.id, selection);
    },
  }),

  "file.restore": viewerMutation({
    type: "File",
    input: ZFileIdSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await restoreFile(viewer.id, input.id);

      return await readFileRecord(ctx, input.id, selection);
    },
  }),
};

const readCategoryRecord = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const [record] = await findCategoryRecords(ctx, [id]);

  if (!record) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Category not found",
    });
  }

  return await readRecord(ctx, categoryDataView, record, selection);
};

const readFileRecord = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const [record] = await findFileRecords(ctx, [id]);

  if (!record) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }

  return await readRecord(ctx, fileDataView, record, selection);
};
