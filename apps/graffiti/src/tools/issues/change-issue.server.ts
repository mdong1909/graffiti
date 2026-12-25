import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray, max, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  categories,
  issueCategories,
  issueFiles,
  issueFollowers,
  issueReads,
  issues,
  teamMembers,
  teams,
  users,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { isActiveMember } from "../../server/team/active-member";
import { findDefaultOwner } from "./default-owner.server";
import { getStatusKind } from "./events";
import { requireIssuesTeam } from "./require-issues-team.server";
import type { RemoveIssueFileInput, UpdateIssueInput } from "./schema";

/** Opens an issue, which goes to whoever gets new ones. Whoever opened it follows it. */
export const createIssue = async (userId: number, { title }: { title: string }) => {
  const teamId = await requireIssuesTeam(userId, "issues.update");
  const now = new Date();

  return await db.transaction(async (tx) => {
    // The next number is read under this lock, so two issues opened at once can't get the same one.
    await lockTeam(tx, teamId);

    const [{ last }] = await tx
      .select({
        last: max(issues.number),
      })
      .from(issues)
      .where(eq(issues.teamId, teamId));
    const ownerId = await findDefaultOwner(tx, teamId);

    const [{ id }] = await tx
      .insert(issues)
      .values({
        teamId,
        number: (last ?? 0) + 1,
        title,
        ownerId,
        createdById: userId,
        createdAt: now,
        lastUpdateAt: now,
      })
      .returning({
        id: issues.id,
      });

    if (ownerId !== userId) {
      await tx.insert(issueFollowers).values({
        issueId: id,
        userId,
      });
    }

    await markRead(tx, userId, [id], now);
    await recordEvent(tx, {
      kind: "issues.opened",
      teamId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title,
      },
    });

    return id;
  });
};

/** Changes what is given. Only a new status is an update: the rest says nothing about progress. */
export const updateIssue = async (
  userId: number,
  { id, title, description, status, ownerId, dueOn, categoryIds }: UpdateIssueInput,
) => {
  const teamId = await requireIssuesTeam(userId, "issues.update");
  const now = new Date();

  await db.transaction(async (tx) => {
    const issue = await lockIssue(tx, teamId, id);
    const isStatusNew = status !== undefined && status !== issue.status;

    await tx
      .update(issues)
      .set({
        // Drizzle leaves a column alone when its value is undefined.
        title,
        description,
        dueOn,
        ...(isStatusNew && {
          status,
          lastUpdateAt: now,
          closedAt: status === IssueStatus.DONE ? now : null,
          closedById: status === IssueStatus.DONE ? userId : null,
        }),
        id,
      })
      .where(eq(issues.id, id));

    const about = {
      teamId,
      actor: {
        userId,
      },
      thingId: id,
    };
    const data = {
      title: title ?? issue.title,
    };

    if (isStatusNew) {
      await markRead(tx, userId, [id], now);
      await recordEvent(tx, {
        ...about,
        kind: getStatusKind(issue.status, status),
        data,
      });
    }

    if (ownerId !== undefined && ownerId !== issue.ownerId) {
      const owner = await giveIssue(tx, { teamId, issueId: id, ownerId });

      if (ownerId === userId) {
        await recordEvent(tx, {
          ...about,
          kind: "issues.taken",
          data,
        });
      } else {
        // News to them, however often they have opened it.
        await tx
          .insert(issueReads)
          .values({
            issueId: id,
            userId: ownerId,
            readAt: NEVER,
          })
          .onConflictDoUpdate({
            target: [issueReads.issueId, issueReads.userId],
            set: {
              readAt: NEVER,
            },
          });
        await recordEvent(tx, {
          ...about,
          kind: "issues.assigned",
          data: {
            ...data,
            owner,
          },
        });
      }
    } else if (isStatusNew && issue.status === IssueStatus.DONE) {
      await replaceOwnerWhoLeft(tx, teamId, issue);
    }

    if (categoryIds) {
      await setCategories(tx, { teamId, issueId: id, categoryIds });
    }
  });

  return id;
};

/** Only for oneself. The owner hears about their issue anyway. */
export const followIssue = async (
  userId: number,
  { id, isFollowing }: { id: string; isFollowing: boolean },
) => {
  const teamId = await requireIssuesTeam(userId, "issues.view");

  await db.transaction(async (tx) => {
    await lockIssue(tx, teamId, id);

    if (isFollowing) {
      await tx
        .insert(issueFollowers)
        .values({
          issueId: id,
          userId,
        })
        .onConflictDoNothing();
    } else {
      await tx
        .delete(issueFollowers)
        .where(and(eq(issueFollowers.issueId, id), eq(issueFollowers.userId, userId)));
    }
  });

  return id;
};

/** Marks the estate's issues as read by the person: the ones in `ids`, or all of them. */
export const readIssues = async (userId: number, ids?: ReadonlyArray<string>) => {
  const teamId = await requireIssuesTeam(userId, "issues.view");

  await db.transaction(async (tx) => {
    const own = await tx
      .select({
        id: issues.id,
      })
      .from(issues)
      .where(and(eq(issues.teamId, teamId), ids && inArray(issues.id, [...ids])));

    await markRead(
      tx,
      userId,
      own.map(({ id }) => id),
      new Date(),
    );
  });
};

/** Takes a file off an issue. The file stays in Files. */
export const removeIssueFile = async (userId: number, { id, fileId }: RemoveIssueFileInput) => {
  const teamId = await requireIssuesTeam(userId, "issues.update");

  await db.transaction(async (tx) => {
    await lockIssue(tx, teamId, id);
    await tx
      .delete(issueFiles)
      .where(and(eq(issueFiles.issueId, id), eq(issueFiles.fileId, fileId)));
  });

  return id;
};

/**
 * Someone's membership can't end while this is held, so nobody keeps an issue they were given as they left. Ending one
 * takes it before the issues, so everything else has to as well, or the two could wait on each other.
 */
export const lockTeam = async (tx: Tx, teamId: number) => {
  await tx
    .select({
      id: teams.id,
    })
    .from(teams)
    .where(eq(teams.id, teamId))
    .for("no key update");
};

/** Holds an issue and its team. Refuses one of another estate as if it didn't exist. */
export const lockIssue = async (tx: Tx, teamId: number, id: string) => {
  await lockTeam(tx, teamId);

  const [issue] = await tx
    .select()
    .from(issues)
    .where(and(eq(issues.id, id), eq(issues.teamId, teamId)))
    .for("no key update");

  if (!issue) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Issue not found",
    });
  }

  return issue;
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

type GiveIssueOptions = {
  teamId: number;
  issueId: string;
  ownerId: number;
};

/** Gives an issue to a member, who then has no need to follow it. Answers with their name. */
const giveIssue = async (tx: Tx, { teamId, issueId, ownerId }: GiveIssueOptions) => {
  const [member] = await tx
    .select({
      name: users.name,
      email: users.email,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, ownerId),
        isActiveMember(teamMembers),
      ),
    );

  if (!member) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "An issue's owner has to be a member of its estate",
    });
  }

  await tx
    .update(issues)
    .set({
      ownerId,
    })
    .where(eq(issues.id, issueId));
  await tx
    .delete(issueFollowers)
    .where(and(eq(issueFollowers.issueId, issueId), eq(issueFollowers.userId, ownerId)));

  return member.name || member.email;
};

/** A finished issue keeps an owner who left, but an open one needs somebody. */
const replaceOwnerWhoLeft = async (
  tx: Tx,
  teamId: number,
  { id, ownerId }: { id: string; ownerId: number },
) => {
  const [member] = await tx
    .select({
      id: teamMembers.id,
    })
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, ownerId),
        isActiveMember(teamMembers),
      ),
    );

  if (!member) {
    await tx
      .update(issues)
      .set({
        ownerId: await findDefaultOwner(tx, teamId),
      })
      .where(eq(issues.id, id));
  }
};

type SetCategoriesOptions = {
  teamId: number;
  issueId: string;
  categoryIds: ReadonlyArray<string>;
};

const setCategories = async (tx: Tx, { teamId, issueId, categoryIds }: SetCategoriesOptions) => {
  const found = await tx
    .select({
      id: categories.id,
    })
    .from(categories)
    .where(and(eq(categories.teamId, teamId), inArray(categories.id, [...categoryIds])));

  if (found.length !== new Set(categoryIds).size) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Category not found",
    });
  }

  await tx.delete(issueCategories).where(eq(issueCategories.issueId, issueId));

  if (found.length > 0) {
    await tx.insert(issueCategories).values(
      found.map(({ id }) => ({
        issueId,
        categoryId: id,
      })),
    );
  }
};

const NEVER = new Date(0);
