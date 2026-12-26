import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import {
  categories,
  events,
  issueCategories,
  issueComments,
  issueFollowers,
  issueReads,
  issues,
  teamMembers,
  users,
} from "../../../db/schema/index";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { getDay } from "../files/file-status";
import { findCommentTexts } from "./comment-texts.server";
import { PROGRESS_KINDS } from "./events";
import { readActivityText, readLinkedText } from "./find-issue-activity.server";
import { findLinkedEvents } from "./linked-events.server";
import { getQuietDays, isOverdue } from "./quiet";

type FindIssuesOptions = {
  teamId: number;
  /** Who is asking, for what they have read. */
  viewerId: number;
  /** Every one the team has, when left out. */
  ids?: ReadonlyArray<string>;
  /** The estate's, when the caller has asked for it already. */
  timeZone?: Promise<string>;
  now: Date;
};

/** A team's issues, the last updated first, with their days in the estate's time zone. */
export const findIssues = async ({
  teamId,
  viewerId,
  ids,
  timeZone: askedTimeZone,
  now,
}: FindIssuesOptions) => {
  const rows = await db
    .select({
      issue: issues,
      ownerName: owners.name,
      ownerEmail: owners.email,
      createdByName: creators.name,
      createdByEmail: creators.email,
      readAt: issueReads.readAt,
      memberSince: teamMembers.createdAt,
    })
    .from(issues)
    .innerJoin(owners, eq(owners.id, issues.ownerId))
    .leftJoin(creators, eq(creators.id, issues.createdById))
    .leftJoin(issueReads, and(eq(issueReads.issueId, issues.id), eq(issueReads.userId, viewerId)))
    .leftJoin(
      teamMembers,
      and(eq(teamMembers.teamId, issues.teamId), eq(teamMembers.userId, viewerId)),
    )
    .where(and(eq(issues.teamId, teamId), ids && inArray(issues.id, [...ids])))
    .orderBy(desc(issues.lastUpdateAt), desc(issues.number));

  const issueIds = rows.map(({ issue }) => issue.id);
  const [categoriesOf, followersOf, newsOf, timeZone] = await Promise.all([
    findCategoriesOf(issueIds),
    findFollowersOf(issueIds),
    findNewsOf(teamId, issueIds),
    askedTimeZone ?? getEstateTimeZone(teamId),
  ]);
  const today = getDay(now, timeZone);

  return rows.map(({ issue, readAt, memberSince, ...people }) => {
    const { id, number, title, description, status, ownerId, dueOn, lastUpdateAt } = issue;
    // What happened before someone joined isn't news to them.
    const seenAt = readAt ?? memberSince;

    return {
      id,
      number,
      title,
      description,
      status,
      ownerId,
      ownerName: people.ownerName || people.ownerEmail,
      /** `YYYY-MM-DD`. */
      dueOn,
      isOverdue: isOverdue(issue, today),
      /** How long it has had no update, once that is a week. */
      quietDays: getQuietDays({ status, updatedOn: getDay(lastUpdateAt, timeZone) }, today),
      /** In ms since the epoch. */
      updatedAt: lastUpdateAt.getTime(),
      isUnread: seenAt === null || lastUpdateAt > seenAt,
      categories: categoriesOf.get(id) ?? [],
      followers: followersOf.get(id) ?? [],
      /** The latest update in a line. */
      news:
        newsOf.get(id) ??
        `${people.createdByName || people.createdByEmail || "The schedule"} opened it`,
    };
  });
};

export type IssueDetails = Awaited<ReturnType<typeof findIssues>>[number];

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
      teamMembers,
      and(
        eq(teamMembers.userId, users.id),
        eq(teamMembers.teamId, issues.teamId),
        isNull(teamMembers.endedAt),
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

/** The last thing said or done about each issue that counts as an update. */
const findNewsOf = async (teamId: number, issueIds: ReadonlyArray<string>) => {
  const [comments, progress, linked] = await Promise.all([
    db
      .selectDistinctOn([issueComments.issueId], {
        id: issueComments.id,
        issueId: issueComments.issueId,
        at: issueComments.createdAt,
        name: users.name,
        email: users.email,
      })
      .from(issueComments)
      .innerJoin(users, eq(users.id, issueComments.authorId))
      .where(and(inArray(issueComments.issueId, [...issueIds]), isNull(issueComments.deletedAt)))
      .orderBy(issueComments.issueId, desc(issueComments.createdAt)),
    db
      .selectDistinctOn([events.thingId])
      .from(events)
      .where(
        and(
          eq(events.teamId, teamId),
          inArray(events.thingId, [...issueIds]),
          inArray(events.kind, [...PROGRESS_KINDS]),
        ),
      )
      .orderBy(events.thingId, desc(events.createdAt), desc(events.id)),
    findLinkedEvents(db, teamId, issueIds),
  ]);
  const texts = await findCommentTexts(comments.map(({ id }) => id));

  const news = new Map<string, { at: Date; text: string }>();

  for (const { id, issueId, at, name, email } of comments) {
    const words = texts.get(id)?.at(-1) || "Added files";

    news.set(issueId, { at, text: `${(name || email).split(" ")[0]}: ${words}` });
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
      text: readActivityText(event),
    })),
  ];

  for (const { issueId, at, text } of happened) {
    const latest = news.get(issueId);

    if (text && (!latest || at >= latest.at)) {
      news.set(issueId, { at, text });
    }
  }

  return new Map([...news].map(([issueId, { text }]) => [issueId, text]));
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
