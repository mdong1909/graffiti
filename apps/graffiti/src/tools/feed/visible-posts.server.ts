import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { and, desc, eq, exists, inArray, or, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { db } from "../../../db/client";
import { events, feedPostEvents, feedPosts, files, issues } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { REPORTING_TOOLS, TOOL_EVENTS } from "../events";
import { filesEvents } from "../files/events";
import { isVisibleFile } from "../files/visible-files.server";
import { issuesEvents } from "../issues/events";
import { isSharedEvent } from "../issues/shared-events.server";
import { isVisibleIssue } from "../issues/visible-issues.server";

/** Whether they read all that the estate's posts say. A contractor reads the part that's about what they can see. */
export const seesWholeFeed = (member: ActiveMembership) => hasPermission(member, "feed.view");

/**
 * The posts a member may see, as a table to select from. For a contractor a post was last active when something they
 * can see happened: its place, or being new, would otherwise tell them of a bid.
 */
export const visiblePosts = (member: ActiveMembership) => {
  const post = {
    id: feedPosts.id,
    estateId: feedPosts.estateId,
    thingType: feedPosts.thingType,
    thingId: feedPosts.thingId,
  };

  if (seesWholeFeed(member)) {
    return db
      .select({
        ...post,
        activeAt: sql`${feedPosts.activeAt}`.mapWith(feedPosts.activeAt).as("activeAt"),
        activeById: sql<number | null>`${feedPosts.activeById}`.as("activeById"),
      })
      .from(feedPosts)
      .where(
        and(
          eq(feedPosts.estateId, member.estateId),
          inArray(
            feedPosts.thingType,
            REPORTING_TOOLS.filter((tool) =>
              hasPermission(member, TOOL_EVENTS[tool].permission),
            ).map((tool) => TOOL_EVENTS[tool].thingType),
          ),
        ),
      )
      .as("visiblePosts");
  }

  return db
    .selectDistinctOn([feedPosts.id], {
      ...post,
      activeAt: sql`${events.createdAt}`.mapWith(events.createdAt).as("activeAt"),
      activeById: sql<number | null>`${events.actorId}`.as("activeById"),
    })
    .from(feedPosts)
    .innerJoin(feedPostEvents, eq(feedPostEvents.postId, feedPosts.id))
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    .where(and(eq(feedPosts.estateId, member.estateId), isVisiblePostEvent(member)))
    .orderBy(feedPosts.id, desc(events.createdAt), desc(events.id))
    .as("visiblePosts");
};

export type VisiblePost = Pick<
  typeof feedPosts.$inferSelect,
  "id" | "estateId" | "thingType" | "thingId" | "activeAt" | "activeById"
>;

/**
 * Matches what a member may read of the events of a post they may see, in a query that joins both. A contractor reads
 * only the ones about an issue or a file they can see, and never of a tender, a bid or signing.
 */
export const isVisiblePostEvent = (member: ActiveMembership): SQL | undefined => {
  if (seesWholeFeed(member)) {
    return undefined;
  }

  if (!hasPermission(member, "feed.viewShared")) {
    return sql`false`;
  }

  return or(
    and(
      eq(feedPosts.thingType, issuesEvents.thingType),
      eq(events.thingType, issuesEvents.thingType),
      or(isSharedEvent(), eq(events.kind, "issues.commented")),
      exists(
        db
          .select({
            id: issues.id,
          })
          .from(issues)
          .where(and(eq(issues.id, events.thingId), isVisibleIssue(member))),
      ),
    ),
    and(
      eq(feedPosts.thingType, filesEvents.thingType),
      eq(events.kind, "files.uploaded"),
      exists(
        db
          .select({
            id: files.id,
          })
          .from(files)
          .where(and(eq(files.id, events.thingId), isVisibleFile(member))),
      ),
    ),
  );
};
