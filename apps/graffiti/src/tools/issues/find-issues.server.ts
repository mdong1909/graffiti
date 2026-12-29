import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import {
  categories,
  events,
  issueCategories,
  issueComments,
  issueCommentTexts,
  issueFollowers,
  issueReads,
  issues,
  issueVendors,
  estateGlobalSettings,
  estateMembers,
  estates,
  users,
  vendors,
} from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { getDay } from "../files/file-status";
import { PROGRESS_KINDS } from "./events";
import { readActivityText, readLinkedText, readSharedText } from "./find-issue-activity.server";
import { findProjects } from "./find-projects.server";
import { findSharedVendors } from "./find-shared-vendors.server";
import { findLinkedEvents } from "./linked-events.server";
import { getQuietDays, isOverdue } from "./quiet";
import { isSharedEvent } from "./shared-events.server";
import {
  hideEmails,
  isSharedByVendor,
  isVisibleIssue,
  seesWholeIssue,
} from "./visible-issues.server";

type FindIssuesOptions = {
  /** What the person asking is, for which issues they may see and how much of each. */
  member: ActiveMembership;
  /** Who is asking, for what they have read. */
  viewerId: number;
  /** Every one they may see, when left out. */
  ids?: ReadonlyArray<string>;
  now: Date;
};

/** The issues a member may see, the last updated first, with their days in the estate's time zone. */
export const findIssues = async ({ member, viewerId, ids, now }: FindIssuesOptions) => {
  const rows = await db
    .select({
      issue: issues,
      ownerName: owners.name,
      ownerEmail: owners.email,
      createdByName: creators.name,
      createdByEmail: creators.email,
      readAt: issueReads.readAt,
      memberSince: estateMembers.createdAt,
      estateTimeZone: estateGlobalSettings.documentTimezone,
    })
    .from(issues)
    .innerJoin(estates, eq(estates.id, issues.estateId))
    .innerJoin(estateGlobalSettings, eq(estateGlobalSettings.id, estates.estateGlobalSettingsId))
    .innerJoin(owners, eq(owners.id, issues.ownerId))
    .leftJoin(creators, eq(creators.id, issues.createdById))
    .leftJoin(issueReads, and(eq(issueReads.issueId, issues.id), eq(issueReads.userId, viewerId)))
    .leftJoin(
      estateMembers,
      and(eq(estateMembers.estateId, issues.estateId), eq(estateMembers.userId, viewerId)),
    )
    .where(and(isVisibleIssue(member), ids && inArray(issues.id, [...ids])))
    .orderBy(desc(issues.lastUpdateAt), desc(issues.number));

  const issueIds = rows.map(({ issue }) => issue.id);
  const [categoriesOf, vendorsOf, sharedWithOf, projects, followersOf, newsOf] = await Promise.all([
    findCategoriesOf(issueIds),
    findVendorsOf(issueIds),
    findSharedVendors(issueIds),
    findProjects(member),
    findFollowersOf(issueIds),
    findNewsOf(member, issueIds),
  ]);
  const seesAll = seesWholeIssue(member);
  const nameOf = (name: string | null, email: string | null) => {
    const shown = name || email;

    return shown && !seesAll ? hideEmails(shown) : shown;
  };

  const found = rows.map(({ issue, readAt, memberSince, estateTimeZone, ...people }) => {
    const { id, number, title, description, status, ownerId, dueOn } = issue;
    const latest = newsOf.get(id);
    const lastUpdateAt = seesAll ? issue.lastUpdateAt : getSharedUpdate(issue, latest);
    const timeZone = estateTimeZone ?? DEFAULT_DOCUMENT_TIME_ZONE;
    const today = getDay(now, timeZone);

    return {
      id,
      number,
      title,
      description,
      status,
      ownerId,
      ownerName: nameOf(people.ownerName, people.ownerEmail) ?? "",
      /** `YYYY-MM-DD`. */
      dueOn,
      isOverdue: isOverdue(issue, today),
      /** How long it has had no update, once that is a week. */
      quietDays: getQuietDays({ status, updatedOn: getDay(lastUpdateAt, timeZone) }, today),
      /** In ms since the epoch. */
      updatedAt: lastUpdateAt.getTime(),
      isUnread: isUnread({ lastUpdateAt, readAt, memberSince }),
      categories: categoriesOf.get(id) ?? [],
      /** Null when it's in none, or in one a contractor isn't on, though the issue is shared with them. */
      projectId: projects.some((project) => project.id === issue.projectId)
        ? issue.projectId
        : null,
      /** The ones whose people see it, through its project too. They see each other here. */
      sharedWith: sharedWithOf.get(id) ?? [],
      /** The ones involved, and whether it's shared with them, apart from its project. */
      vendors: (vendorsOf.get(id) ?? []).filter(
        (vendor) => seesAll || vendor.id === member.vendorId,
      ),
      followers: (followersOf.get(id) ?? []).map((follower) => ({
        ...follower,
        name: seesAll ? follower.name : hideEmails(follower.name),
      })),
      /** The latest update in a line. */
      news:
        latest?.text ??
        `${nameOf(people.createdByName, people.createdByEmail) || "The schedule"} opened it`,
      /** The estate's. */
      timeZone,
    };
  });

  // Theirs isn't the time the database sorted by.
  return seesAll
    ? found
    : found.toSorted((a, b) => b.updatedAt - a.updatedAt || b.number - a.number);
};

/** When a contractor last had news of an issue. The time it keeps also moves with bids and signing. */
const getSharedUpdate = ({ createdAt }: { createdAt: Date }, latest: { at: Date } | undefined) =>
  latest && latest.at > createdAt ? latest.at : createdAt;

export type IssueDetails = Awaited<ReturnType<typeof findIssues>>[number];

type FindTeamIssuesOptions = {
  /** What the person asking is, for which issues they may see. */
  member: ActiveMembership;
  /** Who is asking, for what they have read. */
  viewerId: number;
  ids: ReadonlyArray<string>;
};

/**
 * Which of `ids` the member may see, with what reading their activity needs. Their links are found by the
 * issue's id alone, so nothing of an issue may be read before it's found here or by `findIssues`.
 */
export const findTeamIssues = async ({ member, viewerId, ids }: FindTeamIssuesOptions) => {
  const rows = await db
    .select({
      id: issues.id,
      createdAt: issues.createdAt,
      lastUpdateAt: issues.lastUpdateAt,
      readAt: issueReads.readAt,
      memberSince: estateMembers.createdAt,
      timeZone: estateGlobalSettings.documentTimezone,
    })
    .from(issues)
    .innerJoin(estates, eq(estates.id, issues.estateId))
    .innerJoin(estateGlobalSettings, eq(estateGlobalSettings.id, estates.estateGlobalSettingsId))
    .leftJoin(issueReads, and(eq(issueReads.issueId, issues.id), eq(issueReads.userId, viewerId)))
    .leftJoin(
      estateMembers,
      and(eq(estateMembers.estateId, issues.estateId), eq(estateMembers.userId, viewerId)),
    )
    .where(and(isVisibleIssue(member), inArray(issues.id, [...ids])));
  const newsOf = seesWholeIssue(member)
    ? null
    : await findNewsOf(
        member,
        rows.map(({ id }) => id),
      );

  return rows.map(({ id, timeZone, createdAt, ...seen }) => {
    const lastUpdateAt = newsOf
      ? getSharedUpdate({ createdAt }, newsOf.get(id))
      : seen.lastUpdateAt;

    return {
      id,
      updatedAt: lastUpdateAt.getTime(),
      isUnread: isUnread({ ...seen, lastUpdateAt }),
      /** The estate's. */
      timeZone: timeZone ?? DEFAULT_DOCUMENT_TIME_ZONE,
    };
  });
};

type Seen = {
  lastUpdateAt: Date;
  readAt: Date | null;
  memberSince: Date | null;
};

const isUnread = ({ lastUpdateAt, readAt, memberSince }: Seen) => {
  // What happened before someone joined isn't news to them.
  const seenAt = readAt ?? memberSince;

  return seenAt === null || lastUpdateAt > seenAt;
};

const findCategoriesOf = async (issueIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      issueId: issueCategories.issueId,
      id: categories.id,
      name: categories.name,
    })
    .from(issueCategories)
    .innerJoin(categories, eq(categories.id, issueCategories.categoryId))
    .where(inArray(issueCategories.issueId, [...issueIds]))
    .orderBy(asc(categories.name));

  return groupByIssue(rows);
};

const findVendorsOf = async (issueIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      issueId: issueVendors.issueId,
      id: vendors.id,
      name: vendors.name,
      isShared: sql<boolean>`${issueVendors.sharedAt} is not null and ${issueVendors.unsharedAt} is null`,
      openerId: estateMembers.id,
    })
    .from(issueVendors)
    .innerJoin(vendors, eq(vendors.id, issueVendors.vendorId))
    .leftJoin(estateMembers, isSharedByVendor())
    .where(inArray(issueVendors.issueId, [...issueIds]))
    .orderBy(asc(vendors.name));

  return groupByIssue(
    rows.map(({ openerId, ...vendor }) => ({
      ...vendor,
      /** Its people opened it, so they see it for as long as they have access. */
      isTheirs: openerId !== null,
    })),
  );
};

const findFollowersOf = async (issueIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      issueId: issueFollowers.issueId,
      userId: users.id,
      name: users.name,
      email: users.email,
    })
    .from(issueFollowers)
    .innerJoin(users, eq(users.id, issueFollowers.userId))
    .innerJoin(issues, eq(issues.id, issueFollowers.issueId))
    // Someone who left hears nothing more.
    .innerJoin(
      estateMembers,
      and(
        eq(estateMembers.userId, users.id),
        eq(estateMembers.estateId, issues.estateId),
        isNull(estateMembers.endedAt),
      ),
    )
    .where(inArray(issueFollowers.issueId, [...issueIds]))
    .orderBy(asc(users.name), asc(users.id));

  return groupByIssue(
    rows.map(({ issueId, userId, name, email }) => ({
      issueId,
      userId,
      name: name || email,
    })),
  );
};

/** The last thing said or done about each issue that counts as an update, of what the member may read. */
const findNewsOf = async (member: ActiveMembership, issueIds: ReadonlyArray<string>) => {
  const { estateId } = member;
  const seesAll = seesWholeIssue(member);
  const lastComments = db
    .selectDistinctOn([issueComments.issueId], {
      id: issueComments.id,
      issueId: issueComments.issueId,
      authorId: issueComments.authorId,
      createdAt: issueComments.createdAt,
    })
    .from(issueComments)
    .where(and(inArray(issueComments.issueId, [...issueIds]), isNull(issueComments.deletedAt)))
    .orderBy(issueComments.issueId, desc(issueComments.createdAt))
    .as("lastComments");
  // As it reads now, after any edit.
  const lastTexts = db
    .select({
      text: issueCommentTexts.text,
    })
    .from(issueCommentTexts)
    .where(eq(issueCommentTexts.commentId, lastComments.id))
    .orderBy(desc(issueCommentTexts.createdAt), desc(issueCommentTexts.id))
    .limit(1)
    .as("lastTexts");

  const [comments, progress, linked] = await Promise.all([
    db
      .select({
        issueId: lastComments.issueId,
        at: lastComments.createdAt,
        name: users.name,
        email: users.email,
        text: lastTexts.text,
      })
      .from(lastComments)
      .innerJoin(users, eq(users.id, lastComments.authorId))
      .leftJoinLateral(lastTexts, sql`true`),
    db
      .selectDistinctOn([events.thingId])
      .from(events)
      .where(
        and(
          eq(events.estateId, estateId),
          inArray(events.thingId, [...issueIds]),
          inArray(events.kind, [...PROGRESS_KINDS]),
          seesAll ? undefined : isSharedEvent(),
        ),
      )
      .orderBy(events.thingId, desc(events.createdAt), desc(events.id)),
    seesAll ? findLinkedEvents(db, estateId, issueIds) : [],
  ]);
  const news = new Map<string, { at: Date; text: string }>();

  for (const { issueId, at, name, email, text } of comments) {
    const [author] = (seesAll ? name || email : hideEmails(name || email)).split(" ");

    news.set(issueId, { at, text: `${author}: ${text || "Added files"}` });
  }

  // An issue closes at the same moment as its contract is signed, and that it closed is the news.
  const happened = [
    ...linked.map(({ issueId, event }) => ({
      issueId,
      at: event.createdAt,
      text: readLinkedText(event),
    })),
    ...progress.map((event) => ({
      issueId: event.thingId,
      at: event.createdAt,
      text: seesAll ? readActivityText(event) : readSharedText(event),
    })),
  ];

  for (const { issueId, at, text } of happened) {
    const latest = news.get(issueId);

    if (text && (!latest || at >= latest.at)) {
      news.set(issueId, { at, text });
    }
  }

  return news;
};

const groupByIssue = <Row extends { issueId: string }>(rows: ReadonlyArray<Row>) => {
  const groups = new Map<string, Array<Omit<Row, "issueId">>>();

  for (const { issueId, ...row } of rows) {
    groups.set(issueId, [...(groups.get(issueId) ?? []), row]);
  }

  return groups;
};

const owners = alias(users, "owners");
const creators = alias(users, "creators");
