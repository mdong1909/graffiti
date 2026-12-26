import { eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { issueFollowers, issues } from "../../../db/schema/index";
import type { events } from "../../../db/schema/index";
import { getEventActor, notify } from "../../server/notifications/notify";
import { issuesEvents } from "./events";

type EventRow = typeof events.$inferSelect;

/** Tells the owner of an issue what happened to it, and its followers how it's going. */
export const tellOfIssue = async (tx: Tx, event: EventRow) => {
  const { kind } = event;

  switch (kind) {
    case "issues.opened":
    case "issues.assigned":
    case "issues.started":
    case "issues.paused":
    case "issues.finished":
    case "issues.reopened":
    case "issues.signed": {
      const definition = issuesEvents.kinds[kind];
      const isForOwner = kind === "issues.opened" || kind === "issues.assigned";

      await notify(tx, {
        ...toNotice(event),
        kind,
        userIds: isForOwner
          ? [await findOwner(tx, event.thingId)]
          : await findInvolved(tx, event.thingId),
        data: definition.data.parse(event.data),
      });
      break;
    }

    case "issues.commented": {
      const { title, commentId } = issuesEvents.kinds[kind].data.parse(event.data);

      await notify(tx, {
        ...toNotice(event),
        kind,
        userIds: await findInvolved(tx, event.thingId),
        data: {
          title,
        },
        sourceId: commentId,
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

type InheritedIssue = Pick<typeof issues.$inferSelect, "id" | "teamId" | "ownerId" | "title">;

/** Tells people about the issues they were given because someone left. */
export const tellOfInherited = async (tx: Tx, inherited: ReadonlyArray<InheritedIssue>) => {
  for (const { id, teamId, ownerId, title } of inherited) {
    await notify(tx, {
      kind: "issues.inherited",
      teamId,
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
  teamId: event.teamId,
  actor: getEventActor(event),
  thingId: event.thingId,
});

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
