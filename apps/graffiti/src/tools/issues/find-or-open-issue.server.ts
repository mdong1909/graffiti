import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, ne, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import {
  envelopeItems,
  envelopes,
  issueFiles,
  issues,
  issueTenders,
  estateMembers,
  tenders,
} from "../../../db/schema/index";
import { RECORDING_TIME } from "../../server/events/recording-time";
import { isActiveMember } from "../../server/team/active-member";
import { esignatureEvents } from "../esignature/events";
import { tendersEvents } from "../tenders/events";
import { insertIssue, lockTeam } from "./insert-issue.server";
import { MAX_ISSUE_TITLE } from "./schema";

/** Contracts and tenders, which are always followed as an issue. */
export type FollowedType = typeof esignatureEvents.thingType | typeof tendersEvents.thingType;

export const isFollowed = (thingType: string): thingType is FollowedType =>
  thingType === esignatureEvents.thingType || thingType === tendersEvents.thingType;

type FollowedThing = {
  estateId: number;
  thingType: FollowedType;
  /** The tender's id, or the envelope's. */
  thingId: string;
  /** Whoever sent it for signing just now. An issue that's done doesn't follow a contract that goes out again. */
  senderId?: number | undefined;
};

/**
 * The issue a contract or tender is followed as: an unfinished one that links it, the first linked before others. Opens
 * one when there's none, and answers with it as `opened` for `recordEvent` to report.
 */
export const findOrOpenIssue = async (tx: Tx, thing: FollowedThing) => {
  const { estateId, senderId } = thing;
  const isGoingOut = senderId !== undefined;

  if (!isGoingOut) {
    const found = await findIssueOf(tx, thing);

    if (found) {
      return { id: found, opened: null };
    }
  }

  // Linking a file and finishing an issue take it too, so neither can happen between the check and the new issue.
  await lockTeam(tx, estateId);

  const found = await findIssueOf(tx, thing, { isUnfinished: isGoingOut });

  if (found) {
    return { id: found, opened: null };
  }

  const isTender = thing.thingType === tendersEvents.thingType;
  const { title, fileId, openedById } = isTender
    ? await readTender(tx, thing)
    : await readContract(tx, thing);

  // They could have left since, and an open issue needs somebody.
  const [opener] = await tx
    .select({
      userId: estateMembers.userId,
    })
    .from(estateMembers)
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        eq(estateMembers.userId, openedById),
        isActiveMember(estateMembers),
      ),
    );
  const issueTitle = isTender
    ? fitTitle("Get bids for ", title)
    : fitTitle("Get ", title, " signed");
  const id = await insertIssue(tx, {
    estateId,
    createdById: openedById,
    ownerId: opener?.userId,
    title: issueTitle,
    status: IssueStatus.DOING,
  });

  if (fileId === null) {
    await tx.insert(issueTenders).values({
      issueId: id,
      tenderId: thing.thingId,
      // Never after the deadline, even when it passes just now, so that the issue still closes.
      createdAt: sql`least(${RECORDING_TIME}, (select ${tenders.closesAt} - interval '1 millisecond' from ${tenders} where ${tenders.id} = ${thing.thingId}))`,
    });
  } else {
    await tx.insert(issueFiles).values({
      issueId: id,
      fileId,
      createdAt: RECORDING_TIME,
    });
  }

  return {
    id,
    opened: {
      title: issueTitle,
      openedById,
    },
  };
};

/** Null when no issue links it. */
const findIssueOf = async (
  tx: Tx,
  { estateId, thingType, thingId }: FollowedThing,
  { isUnfinished = false }: { isUnfinished?: boolean } = {},
) => {
  const isEligible = and(
    eq(issues.estateId, estateId),
    isUnfinished ? ne(issues.status, IssueStatus.DONE) : undefined,
  );
  const isDone = sql`(${issues.status} = ${IssueStatus.DONE})`;
  const [found] =
    thingType === tendersEvents.thingType
      ? await tx
          .select({
            id: issues.id,
          })
          .from(issueTenders)
          .innerJoin(issues, eq(issues.id, issueTenders.issueId))
          .where(and(eq(issueTenders.tenderId, thingId), isEligible))
          .orderBy(isDone, asc(issueTenders.createdAt), asc(issues.number))
          .limit(1)
      : await tx
          .select({
            id: issues.id,
          })
          .from(envelopeItems)
          .innerJoin(issueFiles, eq(issueFiles.fileId, envelopeItems.fileId))
          .innerJoin(issues, eq(issues.id, issueFiles.issueId))
          .where(and(eq(envelopeItems.envelopeId, thingId), isEligible))
          .orderBy(isDone, asc(issueFiles.createdAt), asc(issues.number))
          .limit(1);

  return found?.id ?? null;
};

const readTender = async (tx: Tx, { thingId }: FollowedThing) => {
  const [{ title, createdById }] = await tx
    .select({
      title: tenders.title,
      createdById: tenders.createdById,
    })
    .from(tenders)
    .where(eq(tenders.id, thingId));

  return { title, fileId: null, openedById: createdById };
};

const readContract = async (tx: Tx, { thingId, senderId }: FollowedThing) => {
  const [{ title, fileId, userId }] = await tx
    .select({
      title: envelopes.title,
      fileId: envelopeItems.fileId,
      userId: envelopes.userId,
    })
    .from(envelopes)
    .innerJoin(envelopeItems, eq(envelopeItems.envelopeId, envelopes.id))
    .where(eq(envelopes.id, thingId));

  return { title, fileId, openedById: senderId ?? userId };
};

/** A long name is cut short, so that the issue can still be renamed. */
const fitTitle = (before: string, name: string, after = "") => {
  const room = MAX_ISSUE_TITLE - before.length - after.length;

  return `${before}${name.length > room ? `${name.slice(0, room - 1)}…` : name}${after}`;
};
