import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { ZSearchArgsSchema } from "../../../shared/estate-search";
import { ZTagTargetSchema } from "../../../shared/record-tags";
import { readTags } from "../../search/record-tags";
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
  goTo: true,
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
type TagRecord = NonNullable<Awaited<ReturnType<typeof readTags>>> & { id: string };
export const recordTagsDataView = dataView<TagRecord>("RecordTags")({
  id: true,
  choices: true,
  canEdit: true,
});
export type RecordTags = Entity<typeof recordTagsDataView, "RecordTags">;
const recordTagsType = fateType<TagRecord>({
  view: recordTagsDataView,
  byIds: async ({ ctx, ids }) => {
    const reader = await ctx.getMembership();
    if (!reader) {
      return [];
    }
    const rows = await Promise.all(
      ids.map(async (id) => {
        const target = parseArgsRecordId(ZTagTargetSchema, id);
        const tags = target && (await readTags(reader, target));
        return tags && { id, ...tags };
      }),
    );
    return rows.filter((row) => row !== null);
  },
  root: {
    name: "recordTags",
    id: (_ctx, args) => argsRecordId(ZTagTargetSchema, args),
  },
});
export default [estateSearchType, recordTagsType];
