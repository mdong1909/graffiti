import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { db } from "../../../db/client";
import { fateType } from "../../server/fate/define";
import { argsRecordId, parseArgsRecordId } from "../../server/fate/team/args-record-id";
import { findCopy } from "./find-copy.server";
import { ZSha256Schema } from "./schema";

const ZFileCopyArgsSchema = z.object({
  sha256: ZSha256Schema,
});

type FileCopyRecord = {
  id: string;
  fileId: string;
  name: string;
};

export const fileCopyDataView = dataView<FileCopyRecord>("FileCopy")({
  id: true,
  fileId: true,
  name: true,
});

export type FileCopy = Entity<typeof fileCopyDataView, "FileCopy">;

/** The file of the viewer's own estate that a picked one is a copy of, asked before it's sent. */
export const fileCopyType = fateType<FileCopyRecord>({
  view: fileCopyDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    if (!membership) {
      return [];
    }

    const records = await Promise.all(
      ids.map(async (id) => {
        const args = parseArgsRecordId(ZFileCopyArgsSchema, id);
        const copy = args && (await findCopy(db, membership.estateId, args.sha256));

        return (
          copy && {
            id,
            fileId: copy.id,
            name: copy.name,
          }
        );
      }),
    );

    return records.filter((record) => record !== null);
  },
  root: {
    name: "fileCopy",
    id: (_ctx, args) => argsRecordId(ZFileCopyArgsSchema, args),
  },
});

export default [fileCopyType];
