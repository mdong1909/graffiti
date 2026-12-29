import { and, desc, eq, exists, isNull, or } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import {
  estateMembers,
  issueCommentTexts,
  issueFollowers,
  issues,
  notifications,
} from "../../../db/schema/index";
import type { events } from "../../../db/schema/index";
import { findActor } from "../../server/notifications/find-actor";
import { getEventActor, notify } from "../../server/notifications/notify";
import { isActiveMember } from "../../server/team/active-member";
import { issuesEvents, SHARED_KINDS } from "./events";
import { findTagged } from "./find-tagged.server";
import { canSeeIssue } from "./visible-issues.server";

type EventRow = typeof events.$inferSelect;

/** Tells the owner of an issue what happened to it, and its followers how it's going. */
export const tellOfIssue = async (tx: Tx, event: EventRow, knowing: ReadonlyArray<number>) => {
  const { kind } = event;

  switch (kind) {
    case "issues.opened":
    case "issues.assigned":
    case "issues.started":
    case "issues.paused":
    case "issues.finished":
    case "issues.reopened":
    case "issues.signingRefused":
    case "issues.signingCancelled":
    case "issues.signed":
    case "issues.biddingEnded": {
      const definition = issuesEvents.kinds[kind];
      const isForOwner = kind === "issues.opened" || kind === "issues.assigned";

      await notify(tx, {
        ...toNotice(event),
        kind,
        userIds: (isForOwner
          ? [await findOwner(tx, event.thingId)]
          : await findInvolved(tx, event)
        ).filter((userId) => !knowing.includes(userId)),
        data: definition.data.parse(event.data),
      });
      break;
    }

    case "issues.commented": {
      const { title, commentId } = issuesEvents.kinds[kind].data.parse(event.data);
      const tagged = await findTagged(
        tx,
        { id: event.thingId, estateId: event.estateId, authorId: event.actorId },
        await findText(tx, commentId),
      );
      const involved = await findInvolved(tx, event);
      const notice = {
        ...toNotice(event),
        data: {
          title,
        },
        sourceId: commentId,
      };

      // Told once each: that they were tagged says more than that someone commented.
      await notify(tx, { ...notice, kind: "issues.mentioned", userIds: tagged });
      await notify(tx, {
        ...notice,
        kind,
        userIds: involved.filter((userId) => !tagged.includes(userId)),
      });
      break;
    }

    case "issues.shared": {
      const { title, vendorId } = issuesEvents.kinds[kind].data.parse(event.data);
      const people = await tx
        .select({
          userId: estateMembers.userId,
        })
        .from(estateMembers)
        .where(and(eq(estateMembers.vendorId, vendorId), isActiveMember(estateMembers)));

      await notify(tx, {
        ...toNotice(event),
        kind,
        userIds: people.map(({ userId }) => userId),
        data: {
          title,
        },
      });
      break;
    }

    case "issues.quiet":
      await notify(tx, {
        ...toNotice(event),
        kind,
        userIds: [await findOwner(tx, event.thingId)],
        data: issuesEvents.kinds[kind].data.parse(event.data),
      });
      break;
    default:
  }
};

type EditedComment = {
  id: string;
  authorId: number;
  issue: Pick<typeof issues.$inferSelect, "id" | "estateId" | "title">;
  text: string;
};

/** Tells whoever an edit tags. Someone the comment tagged already isn't told again. */
export const tellOfEdit = async (tx: Tx, { id, authorId, issue, text }: EditedComment) => {
  const tagged = await findTagged(tx, { ...issue, authorId }, text);

  if (tagged.length === 0) {
    return;
  }

  const told = await tx
    .select({
      userId: notifications.userId,
    })
    .from(notifications)
    .where(and(eq(notifications.sourceId, id), eq(notifications.kind, "issues.mentioned")));

  await notify(tx, {
    kind: "issues.mentioned",
    estateId: issue.estateId,
    userIds: tagged.filter((userId) => !told.some((each) => each.userId === userId)),
    actor: await findActor(tx, authorId),
    thingId: issue.id,
    data: {
      title: issue.title,
    },
    sourceId: id,
  });
};

type InheritedIssue = Pick<typeof issues.$inferSelect, "id" | "estateId" | "ownerId" | "title">;

/** Tells people about the issues they were given because someone left. */
export const tellOfInherited = async (tx: Tx, inherited: ReadonlyArray<InheritedIssue>) => {
  for (const { id, estateId, ownerId, title } of inherited) {
    await notify(tx, {
      kind: "issues.inherited",
      estateId,
      userIds: [ownerId],
      actor: null,
      thingId: id,
      data: {
        title,
      },
    });
  }
};

const toNotice = (event: EventRow) => ({
  estateId: event.estateId,
  actor: getEventActor(event),
  thingId: event.thingId,
});

/** What a comment says now. */
const findText = async (tx: Tx, commentId: string) => {
  const [latest] = await tx
    .select({
      text: issueCommentTexts.text,
    })
    .from(issueCommentTexts)
    .where(eq(issueCommentTexts.commentId, commentId))
    .orderBy(desc(issueCommentTexts.createdAt), desc(issueCommentTexts.id))
    .limit(1);

  return latest.text;
};

const findOwner = async (tx: Tx, issueId: string) => {
  const [issue] = await tx
    .select({
      ownerId: issues.ownerId,
    })
    .from(issues)
    .where(eq(issues.id, issueId));

  return issue.ownerId;
};

/** Its owner and followers who may know: a contractor isn't told of a tender or signing, or once it isn't shared. */
const findInvolved = async (tx: Tx, { thingId, kind }: EventRow) => {
  const rows = await tx
    .select({
      userId: estateMembers.userId,
    })
    .from(issues)
    .innerJoin(estateMembers, eq(estateMembers.estateId, issues.estateId))
    .where(
      and(
        eq(issues.id, thingId),
        isActiveMember(estateMembers),
        FOR_CONTRACTORS.has(kind) ? canSeeIssue(issues.id) : isNull(estateMembers.vendorId),
        or(
          eq(estateMembers.userId, issues.ownerId),
          exists(
            tx
              .select()
              .from(issueFollowers)
              .where(
                and(
                  eq(issueFollowers.issueId, issues.id),
                  eq(issueFollowers.userId, estateMembers.userId),
                ),
              ),
          ),
        ),
      ),
    );

  return rows.map(({ userId }) => userId);
};

const FOR_CONTRACTORS: ReadonlySet<string> = new Set([...SHARED_KINDS, "issues.commented"]);
