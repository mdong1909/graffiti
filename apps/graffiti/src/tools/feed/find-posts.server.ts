import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, asc, countDistinct, desc, eq, gt, inArray, lt, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  estateMembers,
  events,
  feedPostEvents,
  feedPosts,
  feedReactions,
  feedReads,
  users,
  vendors,
} from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import type { ThingState } from "../define-thing";
import { findEventKind, REPORTING_TOOLS, TOOL_EVENTS } from "../events";
import { findThings } from "../find-things.server";
import { issuesEvents } from "../issues/events";
import { findSharedVendors } from "../issues/find-shared-vendors.server";
import { ALBUM_THING } from "./album-thing.server";
import { findPostComments } from "./find-post-comments.server";
import { nameAlbum } from "./name-album";

export type FeedReader = ActiveMembership & {
  userId: number;
};

/** How many of a post's events are shown: what happened last with what led to it, or the pictures of an album. */
const SHOWN_EVENTS = 4;

/** Where a post was in the feed when it was read. It holds even if the post has moved since. */
type PostPlace = Pick<FeedPostRecord, "id" | "activeAt">;

export const getPostCursor = ({ id, activeAt }: PostPlace) => `${activeAt}:${id}`;

/** The place a cursor names, or null when it isn't one of ours. */
export const parsePostCursor = (cursor: string): PostPlace | null => {
  const [, activeAt, id] = /^(\d{1,13}):(\w+)$/.exec(cursor) ?? [];

  return activeAt && id ? { activeAt: Number(activeAt), id } : null;
};

type FindPostsOptions = {
  /** The place these come after, active longer ago. From the latest when left out. */
  after?: PostPlace;
  take: number;
};

/** What happened in the team as posts, the last active first, from the tools the person may see. */
export const findPosts = async (reader: FeedReader, { after, take }: FindPostsOptions) => {
  const found: Array<FeedPostRecord> = [];
  let place = after;

  // Fewer posts than asked for means the feed has ended, so ones that can't be read are made up for.
  while (found.length < take) {
    const missing = take - found.length;
    const rows = await db
      .select()
      .from(feedPosts)
      .where(
        and(
          isReadable(reader),
          place &&
            or(
              lt(feedPosts.activeAt, new Date(place.activeAt)),
              and(eq(feedPosts.activeAt, new Date(place.activeAt)), lt(feedPosts.id, place.id)),
            ),
        ),
      )
      .orderBy(desc(feedPosts.activeAt), desc(feedPosts.id))
      .limit(missing);

    found.push(...(await readPosts(reader, rows)));

    const last = rows.at(-1);

    if (!last || rows.length < missing) {
      break;
    }

    place = { id: last.id, activeAt: last.activeAt.getTime() };
  }

  return found;
};

export const findPostsByIds = async (reader: FeedReader, ids: ReadonlyArray<string>) =>
  await readPosts(reader, await findReadablePosts(reader, ids));

/** The posts among `ids` that the person may see. */
export const findReadablePosts = async (reader: FeedReader, ids: ReadonlyArray<string>) =>
  await db
    .select()
    .from(feedPosts)
    .where(and(isReadable(reader), inArray(feedPosts.id, [...ids])));

/** Only what a response changes about a post, or null when the person may not see it. */
export const findPostTalk = async (reader: FeedReader, id: string): Promise<PostTalk | null> => {
  const posts = await findReadablePosts(reader, [id]);
  const [talk] = await readTalk(reader, posts);

  return talk ?? null;
};

/** How far the person has read, and how many posts someone else has made active since. */
export const findReading = async (reader: FeedReader) => {
  const { estateId, userId } = reader;
  const [reading] = await db
    .select({
      loadedAt: sql<string>`floor(extract(epoch from least(statement_timestamp(), ${EARLIEST_WRITE})) * 1000)::text`,
      readAt: feedReads.readAt,
      newCount: db.$count(
        feedPosts,
        and(
          isReadable(reader),
          gt(feedPosts.activeAt, feedReads.readAt),
          or(sql`${feedPosts.activeById} is null`, sql`${feedPosts.activeById} <> ${userId}`),
        ),
      ),
    })
    .from(users)
    .leftJoin(feedReads, and(eq(feedReads.userId, users.id), eq(feedReads.estateId, estateId)))
    .where(eq(users.id, userId));

  return {
    loadedAt: Number(reading.loadedAt),
    readAt: reading.readAt?.getTime() ?? null,
    newCount: Number(reading.newCount),
  };
};

/**
 * When the oldest transaction that is still writing began, or null without one. What it reports is timed before it's
 * saved, so a reader who loaded home in between must not be taken to have read up to a time after that. Read from
 * the server's live state and not the query's snapshot, and before the posts are.
 */
const EARLIEST_WRITE = sql`(
  select min(xact_start)
  from pg_stat_activity
  where datname = current_database() and backend_xid is not null and pid <> pg_backend_pid()
)`;

const isReadable = ({ estateId, ...access }: FeedReader) =>
  and(
    eq(feedPosts.estateId, estateId),
    inArray(
      feedPosts.thingType,
      REPORTING_TOOLS.filter((tool) => hasPermission(access, TOOL_EVENTS[tool].permission)).map(
        (tool) => TOOL_EVENTS[tool].thingType,
      ),
    ),
  );

/** What a person needs to comment on a post, besides seeing it. */
export const getCommentPermission = (thingType: string): Permission =>
  thingType === issuesEvents.thingType ? "issues.update" : "feed.respond";

type PostRow = typeof feedPosts.$inferSelect;

const readPosts = async (reader: FeedReader, posts: ReadonlyArray<PostRow>) => {
  const [happened, counts, talks] = await Promise.all([
    findShownEvents(posts),
    countThings(posts),
    readTalk(reader, posts),
  ]);
  const issueIds = posts.flatMap(({ thingType, thingId }) =>
    thingType === issuesEvents.thingType && thingId !== null ? thingId : [],
  );
  const things = await findThings(reader.estateId, (tool) => [
    ...new Set([
      ...happened.flatMap((event) => (event.tool === tool ? event.thingId : [])),
      ...(tool === "issues" ? issueIds : []),
    ]),
  ]);

  return posts.flatMap((post, index): Array<FeedPostRecord> => {
    const own = happened.filter(({ postId }) => postId === post.id);
    const shown = own.map(({ postId: _, thingId, tool, ...event }) => ({
      ...event,
      href: things[tool].get(thingId)?.href ?? null,
    }));
    const [last] = own;
    const count = counts.get(post.id) ?? 0;
    // Whatever happened last, such as a contract being signed, an issue's post is about the issue.
    const issue =
      post.thingType === issuesEvents.thingType && post.thingId !== null
        ? things.issues.get(post.thingId)
        : undefined;
    const album = last ? nameAlbum(post, { kind: last.kind, count }) : null;

    return last
      ? [
          {
            ...talks[index],
            activeAt: post.activeAt.getTime(),
            isOwn: post.activeById === reader.userId,
            album,
            count,
            issue: issue?.title === undefined ? null : { title: issue.title, href: issue.href },
            state:
              album === null
                ? ((issue ?? things[last.tool].get(last.thingId))?.state ?? null)
                : null,
            events: shown,
            canComment: hasPermission(reader, getCommentPermission(post.thingType)),
          },
        ]
      : [];
  });
};

/** What people said to each post, in the posts' order. */
const readTalk = async (
  reader: FeedReader,
  posts: ReadonlyArray<PostRow>,
): Promise<Array<PostTalk>> => {
  const [reactions, comments, sharedVendors] = await Promise.all([
    findReactions(posts),
    findPostComments(reader, posts),
    findSharedVendors(
      posts.flatMap(({ thingType, thingId }) =>
        thingType === issuesEvents.thingType && thingId !== null ? thingId : [],
      ),
    ),
  ]);

  return posts.map(({ id, thingId }) => ({
    id,
    sharedWith: (sharedVendors.get(thingId ?? "") ?? []).map(({ name }) => name),
    reactions: reactions
      .filter(({ postId }) => postId === id)
      .map(({ emoji, userId, name, email }) => ({ emoji, userId, name: name || email })),
    comments: comments.get(id) ?? [],
  }));
};

export type FeedPostRecord = {
  id: string;
  /** When something last happened to it, or someone commented. In ms since the epoch, as every time here. */
  activeAt: number;
  /** The viewer did that themselves, so it isn't news to them. */
  isOwn: boolean;
  /** What a post about several things calls them: "5 files". Null for one about a single thing. */
  album: string | null;
  /** How many things it's about. */
  count: number;
  /** The issue it's about, as it's called now. Null for a post about anything else. */
  issue: { title: string; href: string } | null;
  /** How the thing stands now, whatever has happened since the post. Null for an album, and when there's nothing to say. */
  state: ThingState | null;
  /** The last of them first, one for each thing in an album. At least one. */
  events: Array<PostEvent>;
  /** The earliest first. */
  reactions: Array<PostReaction>;
  /** The earliest first. */
  comments: Array<PostComment>;
  canComment: boolean;
  /** The vendors whose people see the issue it's about, and so read a comment on it. */
  sharedWith: Array<string>;
};

export type PostTalk = Pick<FeedPostRecord, "id" | "reactions" | "comments" | "sharedWith">;

type PostEvent = {
  id: number;
  kind: string;
  /** Null when the app itself did it. */
  actorName: string | null;
  /** Who a contractor works for. */
  actorVendor: string | null;
  actorImageId: string | null;
  title: string;
  sentence: string;
  detail: string | null;
  /** Where what it happened to opens, or null when it can't be. */
  href: string | null;
  at: number;
};

export type PostReaction = {
  emoji: string;
  userId: number;
  name: string;
};

export type PostComment = {
  id: string;
  authorName: string;
  /** Who a contractor works for. */
  authorVendor: string | null;
  authorImageId: string | null;
  /** Empty for one that is only files. */
  text: string;
  /** The names of what came with it. */
  fileNames: Array<string>;
  at: number;
  canDelete: boolean;
  /** The earliest first. */
  reactions: Array<PostReaction>;
};

const getIds = (posts: ReadonlyArray<PostRow>) => posts.map(({ id }) => id);

/** The last events of each post, one for each thing. An issue's comments are shown as comments, so they come last. */
const findShownEvents = async (posts: ReadonlyArray<PostRow>) => {
  const isComment = sql`(${events.kind} = 'issues.commented')`;
  const latest = db
    .select({
      eventId: feedPostEvents.eventId,
      postId: feedPostEvents.postId,
      // A post about one thing shows what happened to it. An album shows each thing once.
      turn: sql<number>`row_number() over (
        partition by ${feedPostEvents.postId}, case when ${feedPosts.thingId} is null then ${ALBUM_THING} end
        order by ${isComment}, ${events.createdAt} desc, ${events.id} desc
      )`.as("turn"),
      isAlbum: sql<boolean>`${feedPosts.thingId} is null`.as("isAlbum"),
      isComment: sql<boolean>`${isComment}`.as("isComment"),
      createdAt: events.createdAt,
    })
    .from(feedPostEvents)
    .innerJoin(feedPosts, eq(feedPosts.id, feedPostEvents.postId))
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    .where(inArray(feedPostEvents.postId, getIds(posts)))
    .as("latest");
  const ranked = db
    .select({
      eventId: latest.eventId,
      postId: latest.postId,
      place: sql<number>`row_number() over (
        partition by ${latest.postId}
        order by ${latest.isComment}, ${latest.createdAt} desc, ${latest.eventId} desc
      )`.as("place"),
    })
    .from(latest)
    .where(sql`not ${latest.isAlbum} or ${latest.turn} = 1`)
    .as("ranked");
  const rows = await db
    .select({
      postId: ranked.postId,
      event: events,
      joined: feedPostEvents.data,
      actorImageId: users.avatarImageId,
      actorVendor: vendors.name,
    })
    .from(ranked)
    .innerJoin(events, eq(events.id, ranked.eventId))
    .innerJoin(feedPostEvents, eq(feedPostEvents.eventId, ranked.eventId))
    .leftJoin(users, eq(users.id, events.actorId))
    .leftJoin(
      estateMembers,
      and(eq(estateMembers.userId, events.actorId), eq(estateMembers.estateId, events.estateId)),
    )
    .leftJoin(vendors, eq(vendors.id, estateMembers.vendorId))
    .where(sql`${ranked.place} <= ${SHOWN_EVENTS}`)
    .orderBy(asc(ranked.place));

  return rows.flatMap(readEvent);
};

type EventRow = {
  postId: string;
  event: typeof events.$inferSelect;
  /** What it says for itself and those before it, or null when it's only itself. */
  joined: unknown;
  actorImageId: string | null;
  actorVendor: string | null;
};

const readEvent = ({ postId, event, joined, actorImageId, actorVendor }: EventRow) => {
  const found = findEventKind(event.kind);
  const text = found?.definition.read(joined ?? event.data);

  if (!found || !text) {
    logger.warn({ eventId: event.id, kind: event.kind }, "An event has data its kind can't read");

    return [];
  }

  return [
    {
      id: event.id,
      postId,
      tool: found.tool,
      thingId: event.thingId,
      kind: event.kind,
      actorName: event.actorName || event.actorEmail,
      actorVendor,
      actorImageId,
      ...text,
      at: event.createdAt.getTime(),
    },
  ];
};

const countThings = async (posts: ReadonlyArray<PostRow>) => {
  const rows = await db
    .select({
      postId: feedPostEvents.postId,
      count: countDistinct(ALBUM_THING),
    })
    .from(feedPostEvents)
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    .where(inArray(feedPostEvents.postId, getIds(posts)))
    .groupBy(feedPostEvents.postId);

  return new Map(rows.map(({ postId, count }) => [postId, count]));
};

const findReactions = async (posts: ReadonlyArray<PostRow>) =>
  await db
    .select({
      postId: feedReactions.postId,
      emoji: feedReactions.emoji,
      userId: feedReactions.userId,
      name: users.name,
      email: users.email,
    })
    .from(feedReactions)
    .innerJoin(users, eq(users.id, feedReactions.userId))
    .where(inArray(feedReactions.postId, getIds(posts)))
    .orderBy(asc(feedReactions.createdAt), asc(feedReactions.userId));
