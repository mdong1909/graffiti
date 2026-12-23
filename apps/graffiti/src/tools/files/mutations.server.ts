import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import {
  confirmFiledDocumentDates,
  endFiledDocument,
  updateFiledDocument,
} from "./change-filed-document.server";
import { filedDocumentDataView, findFiledDocumentRecords } from "./fate.server";
import {
  ZConfirmFiledDocumentDatesSchema,
  ZEndFiledDocumentSchema,
  ZUpdateFiledDocumentSchema,
} from "./schema";

export const filesMutations = {
  "filedDocument.update": viewerMutation({
    type: "FiledDocument",
    input: ZUpdateFiledDocumentSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateFiledDocument(viewer.id, input);

      return await readFiledDocument(ctx, input.id, selection);
    },
  }),

  "filedDocument.confirmDates": viewerMutation({
    type: "FiledDocument",
    input: ZConfirmFiledDocumentDatesSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await confirmFiledDocumentDates(viewer.id, input);

      return await readFiledDocument(ctx, input.id, selection);
    },
  }),

  "filedDocument.end": viewerMutation({
    type: "FiledDocument",
    input: ZEndFiledDocumentSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await endFiledDocument(viewer.id, input.id);

      return await readFiledDocument(ctx, input.id, selection);
    },
  }),
};

const readFiledDocument = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const membership = await ctx.getMembership();
  const [record] = membership ? await findFiledDocumentRecords(membership.teamId, [id]) : [];

  if (!record) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }

  return await readRecord(ctx, filedDocumentDataView, record, selection);
};
