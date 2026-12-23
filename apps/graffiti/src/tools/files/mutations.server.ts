import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import { confirmFileDates, endFile, updateFile } from "./change-file.server";
import { fileDataView, findFileRecords } from "./fate.server";
import { ZConfirmFileDatesSchema, ZEndFileSchema, ZUpdateFileSchema } from "./schema";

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

  "file.end": viewerMutation({
    type: "File",
    input: ZEndFileSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await endFile(viewer.id, input.id);

      return await readFileRecord(ctx, input.id, selection);
    },
  }),
};

const readFileRecord = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const membership = await ctx.getMembership();
  const [record] = membership ? await findFileRecords(membership.teamId, [id]) : [];

  if (!record) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }

  return await readRecord(ctx, fileDataView, record, selection);
};
