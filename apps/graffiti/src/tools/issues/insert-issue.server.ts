import type { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { eq, max, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { issueFollowers, issueReads, issues, estates } from "../../../db/schema/index";
import { findDefaultOwner } from "./default-owner.server";
import { saveReferences } from "./references.server";

type InsertIssueOptions = {
  estateId: number;
  createdById: number;
  /** Whoever gets new ones, when left out. */
  ownerId?: number;
  title: string;
  description?: string;
  status?: IssueStatus;
  projectId?: string | undefined;
};

/** Adds an issue, which whoever opened it follows unless it is theirs. The caller reports that it was opened. */
export const insertIssue = async (
  tx: Tx,
  { estateId, createdById, title, description, status, projectId, ...given }: InsertIssueOptions,
) => {
  const now = new Date();

  // The next number is read under this lock, so two issues opened at once can't get the same one.
  await lockTeam(tx, estateId);

  const [{ last }] = await tx
    .select({
      last: max(issues.number),
    })
    .from(issues)
    .where(eq(issues.estateId, estateId));
  const ownerId = given.ownerId ?? (await findDefaultOwner(tx, estateId));

  const [{ id }] = await tx
    .insert(issues)
    .values({
      estateId,
      number: (last ?? 0) + 1,
      title,
      description,
      status,
      ownerId,
      createdById,
      projectId,
      createdAt: now,
      lastUpdateAt: now,
    })
    .returning({
      id: issues.id,
    });

  if (ownerId !== createdById) {
    await tx.insert(issueFollowers).values({
      issueId: id,
      userId: createdById,
    });
  }

  if (description) {
    await saveReferences(tx, { estateId, issueId: id, commentId: null, text: description });
  }

  await markRead(tx, createdById, [id], now);

  return id;
};

/**
 * Someone's membership can't end while this is held, so nobody keeps an issue they were given as they left. Ending one
 * takes it before the issues, so everything else has to as well, or the two could wait on each other.
 */
export const lockTeam = async (tx: Tx, estateId: number) => {
  await tx
    .select({
      id: estates.id,
    })
    .from(estates)
    .where(eq(estates.id, estateId))
    .for("no key update");
};

export const markRead = async (
  tx: Tx,
  userId: number,
  issueIds: ReadonlyArray<string>,
  readAt: Date,
) => {
  if (issueIds.length === 0) {
    return;
  }

  await tx
    .insert(issueReads)
    .values(
      issueIds.map((issueId) => ({
        issueId,
        userId,
        readAt,
      })),
    )
    .onConflictDoUpdate({
      target: [issueReads.issueId, issueReads.userId],
      set: {
        readAt: sql`greatest(${issueReads.readAt}, excluded."readAt")`,
      },
    });
};
