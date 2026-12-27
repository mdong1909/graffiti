import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { ZSearchArgsSchema } from "../../../shared/estate-search";
import { searchEstate } from "../../search/search-estate";
import { fateType } from "../define";
import { argsRecordId, parseArgsRecordId } from "../team/args-record-id";

type RecordData = Awaited<ReturnType<typeof searchEstate>> & { id: string };
export const estateSearchDataView = dataView<RecordData>("EstateSearch")({
  id: true,
  hits: true,
  tags: true,
  total: true,
  counts: true,
});
export type EstateSearch = Entity<typeof estateSearchDataView, "EstateSearch">;
export const estateSearchType = fateType<RecordData>({
  view: estateSearchDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();
    if (!membership) {
      return [];
    }
    const records = await Promise.all(
      ids.map(async (id) => {
        const args = parseArgsRecordId(ZSearchArgsSchema, id);
        return args && { id, ...(await searchEstate(membership, args)) };
      }),
    );
    return records.filter((record) => record !== null);
  },
  root: {
    name: "estateSearch",
    id: (_ctx, args) => argsRecordId(ZSearchArgsSchema, args),
  },
});
export default [estateSearchType];
