import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, eq, gt, isNull, notExists, sql } from "drizzle-orm";
import { alias, unionAll } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";

/** For each word, the ids of the team's files whose newest upload has a word that starts with it. */
export const findFilesWithWords = async (estateId: number, words: ReadonlyArray<string>) => {
  const [first, second, ...rest] = words.map((word) => selectFilesWithWord(estateId, word));
  const rows = words.length > 1 ? await unionAll(first, second, ...rest) : await first;
  const found = new Map(words.map((word) => [word, new Set<string>()]));

  for (const { word, id } of rows) {
    found.get(word)?.add(id);
  }

  return found;
};

const selectFilesWithWord = (estateId: number, word: string) => {
  const newer = alias(fileVersions, "newer");
  // Quoted, so what was typed is only ever words and never the operators of a search.
  const query = `'${word.replaceAll(/['\\]/g, (character) => character + character)}':*`;

  return db
    .select({
      word: sql<string>`${word}::text`.as("word"),
      id: files.id,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(files.estateId, estateId),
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
};
