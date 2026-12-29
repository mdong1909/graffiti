import { askGemma, isGemmaOn } from "@graffiti/server/ai/gemma.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import { mergeTags, restoreAliases } from "./administer-tags.server";
import { createCategory, setFileCategories, updateCategory } from "./categories.server";
import { updateFile } from "./change-file.server";
import {
  categoryDataView,
  fileDataView,
  findCategoryRecords,
  findFileRecords,
} from "./fate.server";
import { requireFilesTeam } from "./require-files-team.server";
import {
  ZCreateCategoryInputSchema,
  ZFileIdSchema,
  ZMergeTagsInputSchema,
  ZReviewRuleInputSchema,
  ZRestoreAliasesInputSchema,
  ZSetFileCategoriesInputSchema,
  ZUpdateCategoryInputSchema,
  ZUpdateFileSchema,
} from "./schema";
import { startCategorizingFile } from "./start-categorizing.server";
import { reviewRule } from "./tag-learning.server";
import { restoreFile, trashFile } from "./trash.server";

export const filesMutations = {
  "file.recheck": viewerMutation({
    type: "File",
    input: ZFileIdSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await requireFilesTeam(viewer.id, "files.manage");
      const [file] = await findFileRecords(ctx, [input.id]);
      if (!file || file.tenderId || file.isPhoto || file.deletedOn) {
        throw new AppError(AppErrorCode.NOT_FOUND, { message: "No PDF to check" });
      }
      await startCategorizingFile(input.id, true);
      return await readFileRecord(ctx, input.id, selection);
    },
  }),
  "file.update": viewerMutation({
    type: "File",
    input: ZUpdateFileSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateFile(viewer.id, input);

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

  "category.restoreAliases": viewerMutation({
    type: "Category",
    input: ZRestoreAliasesInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      await restoreAliases(await ctx.getMembership(), input);
      return await readCategoryRecord(ctx, input.id, selection);
    },
  }),
  "category.reviewRule": viewerMutation({
    type: "Category",
    input: ZReviewRuleInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await reviewRule(await ctx.getMembership(), viewer.id, input);
      return await readCategoryRecord(ctx, input.id, selection);
    },
  }),
  "category.merge": viewerMutation({
    type: "Category",
    input: ZMergeTagsInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const id = await mergeTags(await ctx.getMembership(), input);
      return await readCategoryRecord(ctx, id, selection);
    },
  }),
  "category.create": viewerMutation({
    type: "Category",
    input: ZCreateCategoryInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const id = await createCategory(viewer.id, input, isGemmaOn() ? askGemma : undefined);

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
