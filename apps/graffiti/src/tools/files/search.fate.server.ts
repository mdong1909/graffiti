import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { requireViewer } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { argsRecordId, parseArgsRecordId } from "../../server/fate/team/args-record-id";
import { searchFiles } from "./search-files.server";

const ZFileSearchArgsSchema = z.object({
  query: z.string().trim().min(1).max(1024),
});

type FileSearchRecord = {
  id: string;
  /** How many files match, with the ones past the limit. */
  total: number;
  /** JSON text of `ZFoundFilesSchema`. As `File` records they would overwrite the ones the page holds. */
  files: string;
  /** Every file that matches, for a page that has their details. */
  fileIds: Array<string>;
  tags: Array<string>;
};

export const fileSearchDataView = dataView<FileSearchRecord>("FileSearch")({
  id: true,
  total: true,
  files: true,
  tags: true,
  fileIds: true,
});

export type FileSearch = Entity<typeof fileSearchDataView, "FileSearch">;

/** The header's search of the viewer's own estate. An id holds only what was typed, never whose files to look in. */
export const fileSearchType = fateType<FileSearchRecord>({
  view: fileSearchDataView,
  byIds: async ({ ctx, ids }) => {
    requireViewer(ctx);

    const membership = await ctx.getMembership();

    const records = await Promise.all(
      ids.map(async (id) => {
        const args = parseArgsRecordId(ZFileSearchArgsSchema, id);

        if (!args) {
          return null;
        }

        const {
          total,
          files,
          tags,
          ids: fileIds,
        } = await searchFiles({
          membership,
          words: args.query,
          now: new Date(),
        });

        return {
          id,
          total,
          tags,
          files: JSON.stringify(files),
          fileIds,
        };
      }),
    );

    return records.filter((record) => record !== null);
  },
  root: {
    name: "fileSearch",
    id: (_ctx, args) => argsRecordId(ZFileSearchArgsSchema, args),
  },
});

export default [fileSearchType];
