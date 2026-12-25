import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, eq, gt, isNull, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";

/** The team's files whose newest upload has a word that starts with this one. */
export const findFilesWithWord = async (teamId: number, word: string): Promise<Set<string>> => {
  const newer = alias(fileVersions, "newer");
  // Quoted, so what was typed is only ever words and never the operators of a search.
  const query = `'${word.replaceAll(/['\\]/g, (character) => character + character)}':*`;

  const rows = await db
    .select({
      id: files.id,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(files.teamId, teamId),
        isNull(files.deletedAt),
        eq(fileVersions.kind, FileVersionKind.UPLOADED),
        sql`to_tsvector('simple', ${fileVersions.text}) @@ to_tsquery('simple', ${query})`,
        notExists(
          db
            .select({
              id: newer.id,
            })
            .from(newer)
            .where(
              and(
                eq(newer.fileId, fileVersions.fileId),
                eq(newer.kind, FileVersionKind.UPLOADED),
                gt(newer.createdAt, fileVersions.createdAt),
              ),
            ),
        ),
      ),
    );

  return new Set(rows.map(({ id }) => id));
};
