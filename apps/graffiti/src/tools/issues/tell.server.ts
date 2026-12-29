import { and, desc, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { issueCommentTexts, issueFollowers, issues, notifications } from "../../../db/schema/index";
import type { events } from "../../../db/schema/index";
import { findActor } from "../../server/notifications/find-actor";
import { getEventActor, notify } from "../../server/notifications/notify";
import { issuesEvents } from "./events";
import { findTagged } from "./find-tagged.server";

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
          : await findInvolved(tx, event.thingId)
        ).filter((userId) => !knowing.includes(userId)),
        data: definition.data.parse(event.data),
      });
      break;
    }

    case "issues.commented": {
      const { title, commentId } = issuesEvents.kinds[kind].data.parse(event.data);
      const tagged = await findTagged(
        tx,
        { id: event.thingId, estateId: event.estateId },
        await findText(tx, commentId),
      );
      const involved = await findInvolved(tx, event.thingId);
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
  const tagged = await findTagged(tx, issue, text);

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

const findInvolved = async (tx: Tx, issueId: string) => {
  const ownerId = await findOwner(tx, issueId);
  const followers = await tx
    .select({
      userId: issueFollowers.userId,
    })
    .from(issueFollowers)
    .where(eq(issueFollowers.issueId, issueId));

  return [ownerId, ...followers.map(({ userId }) => userId)];
};
