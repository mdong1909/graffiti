import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { planTagMerge, tagVersion, aliasConflict } from "@graffiti/shared/tags/administration.ts";
import type { TagTerm } from "@graffiti/shared/tags/vocabulary.ts";
import { and, eq, asc, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  categories,
  estates,
  fileCategories,
  issueCategories,
  equipmentCategories,
  vendorCategories,
  tagDecisions,
} from "../../../db/schema/index";
import { searchSubjects } from "../../server/search/record-tags";
import type { MergeTagsInput, RestoreAliasesInput } from "./schema";

type Reader = MemberAccess & { estateId: number };
const fail = (userMessage: string) =>
  new AppError(AppErrorCode.INVALID_REQUEST, { message: userMessage, userMessage });

export const lockedTags = async (tx: Tx, estateId: number) => {
  await tx
    .select({
      id: estates.id,
    })
    .from(estates)
    .where(eq(estates.id, estateId))
    .for("no key update");
  return await tx
    .select()
    .from(categories)
    .where(eq(categories.estateId, estateId))
    .orderBy(asc(categories.id))
    .for("update");
};

export const checkTerms = (candidate: TagTerm, others: ReadonlyArray<TagTerm>) => {
  const conflict = aliasConflict(candidate, others);
  if (conflict) {
    throw new AppError(AppErrorCode.ALREADY_EXISTS, { message: conflict, userMessage: conflict });
  }
};

export const mergeTags = async (reader: Reader | null, input: MergeTagsInput) => {
  if (!reader || !hasPermission(reader, "estate.manage")) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }
  const { estateId } = reader;
  const { from, to } = input;
  const inheriting = await findRecordsWithTag(reader, to);
  return await db.transaction(
    async (tx) => {
      const all = await lockedTags(tx, estateId);
      const source = all.find((tag) => tag.id === from);
      const target = all.find((tag) => tag.id === to);
      if (!source || !target) {
        throw new AppError(AppErrorCode.NOT_FOUND, { message: "Tag not found" });
      }
      if (
        tagVersion(source) !== input.sourceVersion ||
        tagVersion(target) !== input.targetVersion
      ) {
        throw fail("A tag changed. Reload settings and review the merge again.");
      }
      const { aliases, filingRules, error } = planTagMerge(source, target, all);
      if (error) {
        throw fail(error);
      }
      for (const [table, owner] of [
        [issueCategories, issueCategories.issueId],
        [equipmentCategories, equipmentCategories.equipmentId],
        [vendorCategories, vendorCategories.vendorId],
      ] as const) {
        const column = sql.identifier(owner.name);
        await tx.execute(sql`insert into ${table} (${column},"categoryId")
 select ${column},${to} from ${table} where "categoryId"=${from}
 on conflict do nothing`);
      }
      await tx.execute(sql`insert into ${tagDecisions} ("estateId","kind","recordId","categoryId","applied","tenderId","pinId","mapId")
 select "estateId","kind","recordId",${to},"applied","tenderId","pinId","mapId" from ${tagDecisions}
 where "categoryId"=${from} and "estateId"=${estateId}
 and ("applied" or not "recordId" = any(array(select jsonb_array_elements_text(${JSON.stringify(inheriting)}::jsonb))))
 on conflict do nothing`);
      // A person's decision wins, and two keep the destination's choice. Taking off one of two tags for the same thing
      // is no reason to lose the other, so a removal never undoes a destination tag that's applied.
      await tx.execute(sql`insert into ${fileCategories} ("fileId","categoryId","status","setBy","example","decidedAt","reviewerId","baseline","adjustment")
 select "fileId",${to},"status","setBy","example","decidedAt","reviewerId","baseline","adjustment" from ${fileCategories} where "categoryId"=${from}
 on conflict ("fileId","categoryId") do update set "status"=excluded."status","setBy"=excluded."setBy","example"=excluded."example","decidedAt"=excluded."decidedAt","reviewerId"=excluded."reviewerId","baseline"=excluded."baseline","adjustment"=excluded."adjustment"
 where ${fileCategories.setBy}='AI' and (excluded."status"='APPLIED' or (excluded."setBy"='PERSON' and ${fileCategories.status}<>'APPLIED'))`);
      await tx
        .update(categories)
        .set({
          aliases,
          filingRules,
        })
        .where(and(eq(categories.estateId, estateId), eq(categories.id, to)));
      await tx
        .delete(categories)
        .where(and(eq(categories.estateId, estateId), eq(categories.id, from)));
      return to;
    },
    { isolationLevel: "serializable" },
  );
};

/** The tenders and places on the map that show a tag, whether they inherit it or someone put it there. */
const findRecordsWithTag = async (reader: Reader, tagId: string) => {
  const vocabulary = await db
    .select()
    .from(categories)
    .where(eq(categories.estateId, reader.estateId));
  const [tenders, places] = await Promise.all([
    searchSubjects(reader, "Tenders", vocabulary, [[tagId]], []),
    searchSubjects(reader, "Map", vocabulary, [[tagId]], []),
  ]);

  return [...tenders, ...places].map(({ recordId }) => recordId);
};

export const restoreAliases = async (
  reader: Reader | null,
  { id, expected, aliases }: RestoreAliasesInput,
) => {
  if (!reader || !hasPermission(reader, "files.manage")) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }
  const { estateId } = reader;
  await db.transaction(async (tx) => {
    const tags = await lockedTags(tx, estateId);
    const current = tags.find((tag) => tag.id === id);
    if (!current || JSON.stringify(current.aliases) !== JSON.stringify(expected)) {
      throw fail("The aliases changed. Reload settings to see the latest list.");
    }
    checkTerms(
      { name: current.name, aliases },
      tags.filter((tag) => tag.id !== id),
    );
    await tx
      .update(categories)
      .set({
        aliases,
      })
      .where(and(eq(categories.estateId, estateId), eq(categories.id, id)));
  });
};
