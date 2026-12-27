import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZLogSearchInputSchema } from "@graffiti/shared/search/log.ts";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { ZTagTargetSchema } from "../../../shared/record-tags";
import { changeTag, readTags } from "../../search/record-tags";
import { logSearch } from "../../search/search-logs";
import { readRecord, viewerMutation } from "../define";
import { recordTagsDataView } from "./types";

type LoggedSearchRecord = {
  id: number;
};

/** What logging a search answers. Never readable by id. */
export const loggedSearchDataView = dataView<LoggedSearchRecord>("LoggedSearch")({
  id: true,
});

export type LoggedSearch = Entity<typeof loggedSearchDataView, "LoggedSearch">;

const ZChangeTagInputSchema = ZTagTargetSchema.extend({
  categoryId: z.string().min(1).max(100),
  applied: z.boolean().nullable(),
});
export const searchMutations = {
  "recordTags.change": viewerMutation({
    type: "RecordTags",
    input: ZChangeTagInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const reader = await ctx.getMembership();
      if (!reader) {
        throw new AppError(AppErrorCode.UNAUTHORIZED);
      }
      await changeTag(reader, input);
      const tags = await readTags(reader, input);
      if (!tags) {
        throw new AppError(AppErrorCode.NOT_FOUND);
      }
      return await readRecord(
        ctx,
        recordTagsDataView,
        { id: JSON.stringify(ZTagTargetSchema.parse(input)), ...tags },
        selection,
      );
    },
  }),

  "search.log": viewerMutation({
    type: "LoggedSearch",
    input: ZLogSearchInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readRecord(
        ctx,
        loggedSearchDataView,
        {
          id: await logSearch(viewer.id, input),
        },
        selection,
      ),
  }),
};
