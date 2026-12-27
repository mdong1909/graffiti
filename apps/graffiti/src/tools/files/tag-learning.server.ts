import { hashString } from "@graffiti/server/crypto/hash-string.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { tagSupport } from "@graffiti/shared/tags/learning.ts";
import type { TagVote } from "@graffiti/shared/tags/learning.ts";
import { tagKey } from "@graffiti/shared/tags/vocabulary.ts";
import { and, desc, eq, isNotNull, isNull, ne, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { categories, fileCategories, files, tagRuleReviews } from "../../../db/schema/index";
import { lockedTags } from "./administer-tags.server";
import type { CategoryDetails } from "./categories.server";

const recentVotes = async (tx: Pick<Tx, "select">, estateId: number, exclude?: string) => {
  const rows = await tx
    .select({
      categoryId: fileCategories.categoryId,
      fileId: files.id,
      name: files.name,
      example: fileCategories.example,
      status: fileCategories.status,
      decidedAt: fileCategories.decidedAt,
      reviewerId: fileCategories.reviewerId,
      fingerprint: files.tagFingerprint,
      baseline: fileCategories.baseline,
      adjustment: fileCategories.adjustment,
    })
    .from(fileCategories)
    .innerJoin(files, eq(files.id, fileCategories.fileId))
    .where(
      and(
        eq(files.estateId, estateId),
        exclude ? ne(files.id, exclude) : undefined,
        isNull(files.deletedAt),
        isNull(files.bidId),
        eq(fileCategories.setBy, "PERSON"),
        isNotNull(fileCategories.reviewerId),
        isNotNull(fileCategories.example),
        isNotNull(files.tagFingerprint),
      ),
    )
    .orderBy(desc(fileCategories.decidedAt), files.id, fileCategories.categoryId)
    .limit(500);
  return rows;
};

export const adjustmentsFor = async (
  tx: Pick<Tx, "select">,
  estateId: number,
  fileId: string,
  pattern: string,
  fingerprint: string,
) => {
  const rows = await recentVotes(tx, estateId, fileId);
  const groups = new Map<string, Array<TagVote>>();
  for (const row of rows) {
    if (row.fingerprint === fingerprint) {
      continue;
    }
    const group = groups.get(row.categoryId) ?? [];
    group.push(row);
    groups.set(row.categoryId, group);
  }
  const now = Date.now();
  return new Map(
    [...groups].map(([id, votes]) => [id, tagSupport(votes, pattern, now).adjustment]),
  );
};

export const proposedRules = async (
  tx: Pick<Tx, "select">,
  estateId: number,
  tags: Array<CategoryDetails>,
) => {
  if (!tags.length) {
    return [];
  }
  const rows = await recentVotes(tx, estateId);
  const reviewed = await tx
    .select({
      categoryId: tagRuleReviews.categoryId,
      pattern: tagRuleReviews.pattern,
    })
    .from(tagRuleReviews)
    .where(
      inArray(
        tagRuleReviews.categoryId,
        tags.map((t) => t.id),
      ),
    );
  const used = new Set(tags.flatMap((t) => t.filingRules.map(tagKey)));
  const now = Date.now();
  return tags.flatMap((tag) => {
    if (!tag.rulesEnabled || tag.filingRules.length >= 8) {
      return [];
    }
    const votes = rows.filter((v) => v.categoryId === tag.id);
    if (votes.length < 5) {
      return [];
    }
    const inspected = new Set<string>();
    for (const vote of votes) {
      const pattern = vote.example;
      if (
        !pattern ||
        vote.status !== "APPLIED" ||
        inspected.has(pattern) ||
        inspected.size >= 24 ||
        used.has(tagKey(pattern)) ||
        reviewed.some((r) => r.categoryId === tag.id && r.pattern === pattern)
      ) {
        continue;
      }
      inspected.add(pattern);
      const result = tagSupport(votes, pattern, now);
      if (!result.propose || !result.supporting.includes(vote.fileId)) {
        continue;
      }
      const support = votes.filter((v) => result.supporting.includes(v.fileId));
      const token = hashString(
        JSON.stringify([
          tag.id,
          tag.name,
          tag.filingRules,
          pattern,
          votes.map((v) => [v.fileId, v.decidedAt, v.status, v.reviewerId]),
        ]),
      );
      return [
        {
          categoryId: tag.id,
          name: tag.name,
          pattern,
          token,
          count: support.length,
          total: result.total,
          reviewers: result.reviewers,
          files: support.slice(0, 5).map((v) => v.name),
        },
      ];
    }
    return [];
  });
};

export const reviewRule = async (
  reader: (MemberAccess & { estateId: number }) | null,
  userId: number,
  input: { id: string; token: string; approve: boolean },
) => {
  if (!reader || !hasPermission(reader, "estate.manage")) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }
  return await db.transaction(
    async (tx) => {
      const tags = await lockedTags(tx, reader.estateId);
      const tag = tags.find((t) => t.id === input.id);
      const draft = (await proposedRules(tx, reader.estateId, tags)).find(
        (r) => r.categoryId === input.id && r.token === input.token,
      );
      if (!tag || !draft) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "Stale suggestion",
          userMessage: "This suggestion changed. Reload settings to review it again.",
        });
      }
      await tx.insert(tagRuleReviews).values({
        categoryId: tag.id,
        reviewerId: userId,
        pattern: draft.pattern,
        approved: input.approve,
      });
      if (input.approve) {
        await tx
          .update(categories)
          .set({
            filingRules: [...tag.filingRules, draft.pattern],
          })
          .where(eq(categories.id, tag.id));
      }
    },
    { isolationLevel: "serializable" },
  );
};
