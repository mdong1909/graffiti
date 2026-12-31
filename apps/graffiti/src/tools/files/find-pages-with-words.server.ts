import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";
import { PAGE_BREAK } from "./search-text";
import { writeWordQuery } from "./word-query";

/**
 * The pages of each file's newest upload that have the most of the words, in order. A file is left out when it has one
 * page, when none has a word, and when its words were kept before their pages were.
 */
export const findPagesWithWords = async (
  estateId: number,
  { fileIds, words }: { fileIds: ReadonlyArray<string>; words: ReadonlyArray<string> },
) => {
  const best = new Map<string, Array<number>>();

  if (fileIds.length === 0 || words.length === 0) {
    return best;
  }

  const newest = db
    .selectDistinctOn([fileVersions.fileId], {
      fileId: fileVersions.fileId,
      text: fileVersions.text,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(files.estateId, estateId),
        isNull(files.deletedAt),
        inArray(files.id, [...fileIds]),
        eq(fileVersions.kind, FileVersionKind.UPLOADED),
      ),
    )
    .orderBy(fileVersions.fileId, desc(fileVersions.createdAt))
    .as("newest");
  const count = sql.join(
    words.map((word) => sql`(page.words @@ to_tsquery('simple', ${writeWordQuery(word)}))::int`),
    sql` + `,
  );
  const rows = await db
    .select({
      fileId: newest.fileId,
      page: sql<number>`page.number`,
      count: sql<number>`${count}`,
    })
    .from(newest)
    .innerJoinLateral(
      sql`(
        select number::int as number, to_tsvector('simple', words) as words
        from unnest(string_to_array(${newest.text}, ${PAGE_BREAK})) with ordinality as pages(words, number)
      ) as page`,
      sql`${count} > 0`,
    )
    .where(sql`strpos(${newest.text}, ${PAGE_BREAK}) > 0`)
    .orderBy(newest.fileId, sql`${count} desc`, sql`page.number`);
  const most = new Map<string, number>();

  for (const row of rows) {
    if (row.count < (most.get(row.fileId) ?? 0)) {
      continue;
    }

    most.set(row.fileId, row.count);
    best.set(row.fileId, [...(best.get(row.fileId) ?? []), row.page]);
  }

  return best;
};
