import { ZLogSearchInputSchema } from "@graffiti/shared/search/log.ts";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { logSearch } from "../../search/search-logs";
import { readRecord, viewerMutation } from "../define";

type LoggedSearchRecord = {
  id: number;
};

/** What logging a search answers. Never readable by id. */
export const loggedSearchDataView = dataView<LoggedSearchRecord>("LoggedSearch")({
  id: true,
});

export type LoggedSearch = Entity<typeof loggedSearchDataView, "LoggedSearch">;

export const searchMutations = {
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
