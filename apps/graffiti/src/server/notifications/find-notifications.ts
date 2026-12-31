import { hasSomePermission } from "@graffiti/shared/constants/permissions.ts";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  feedComments,
  issues,
  notifications,
  users,
  vendorComments,
} from "../../../db/schema/index";
import { ESTATE_SETTINGS_PATH } from "../../shared/estate-settings";
import { TOOL_ASKS } from "../../tools/asks.server";
import { findReadablePosts } from "../../tools/feed/find-posts.server";
import type { FeedReader } from "../../tools/feed/find-posts.server";
import { formatPostPath } from "../../tools/feed/paths";
import { findThings } from "../../tools/find-things.server";
import { findCommentTexts } from "../../tools/issues/comment-texts.server";
import {
  hideEmails,
  isVisibleIssue,
  seesWholeIssue,
} from "../../tools/issues/visible-issues.server";
import { findNotificationKind } from "../../tools/notifications";
import type { NotificationSource } from "../../tools/notifications";
import { COMMENTS_ANCHOR } from "../../tools/vendors/paths";
import { groupNotifications } from "./group-notifications";
import type { AskRow } from "./group-notifications";
import { DATABASE_NOW } from "./notify";

/** How many rows the bell shows. */
const MOST_ROWS = 30;

/** How many notifications those rows are made from, so one busy issue can't make this read thousands. */
const MOST_READ = 500;

/**
 * What waits for the person, and what they were told in the last 30 days, a row for each thing. Leaves out what they
 * may no longer see.
 */
export const findNotifications = async (reader: FeedReader) => {
  const found = await db
    .select({
      notification: notifications,
      actorImageId: users.avatarImageId,
    })
    .from(notifications)
    .leftJoin(users, eq(users.id, notifications.actorId))
    .where(and(isTold(reader), gte(notifications.at, sql`${DATABASE_NOW} - interval '30 days'`)))
    .orderBy(desc(notifications.at), desc(notifications.id))
    .limit(MOST_READ);
  const readable = await leaveOutHidden(
    reader,
    found.flatMap((row) => readNotification(reader, row)),
  );
  // What someone was told to do shows only as long as it waits for them.
  const told = readable.filter(isAsk);
  const news = readable.filter((each) => !isAsk(each));
  const [asks, links, words] = await Promise.all([
    findAsks(reader, told),
    findLinks(reader, news),
    findWords(news),
  ]);
  const rows = groupNotifications(
    news.flatMap(({ thingId, sourceId, ...notification }) => {
      const { source } = notification;
      const href = links[source].get(thingId)?.href ?? null;

      // A post is only left out of the links when the person may not see what it's about.
      return source === "feed" && href === null
        ? []
        : {
            ...notification,
            href,
            detail: (sourceId && words.get(sourceId)) || notification.detail,
          };
    }),
    MOST_ROWS,
  );

  return { asks, rows };
};

/** Marks what the person was shown as read. Someone else's ids, and what isn't out yet, stay as they are. */
export const readNotifications = async (reader: FeedReader, ids: ReadonlyArray<number>) => {
  await db
    .update(notifications)
    .set({
      readAt: DATABASE_NOW,
    })
    .where(and(isTold(reader), inArray(notifications.id, [...ids]), isNull(notifications.readAt)));
};

const isTold = ({ estateId, userId }: FeedReader) =>
  and(
    eq(notifications.userId, userId),
    eq(notifications.estateId, estateId),
    lte(notifications.at, DATABASE_NOW),
  );

type FoundRow = {
  notification: typeof notifications.$inferSelect;
  actorImageId: string | null;
};

const readNotification = (reader: FeedReader, { notification, actorImageId }: FoundRow) => {
  const { id, kind, actorName, thingId, sourceId, data, at, readAt } = notification;
  const found = findNotificationKind(kind);
  const text = found?.definition.read(data);

  if (!found || !text) {
    logger.warn({ notificationId: id, kind }, "A notification has data its kind can't read");

    return [];
  }

  if (!hasSomePermission(reader, found.permission)) {
    return [];
  }

  return [
    {
      id,
      source: found.source,
      thingKey: `${found.thingType}:${thingId}`,
      thingId,
      sourceId,
      kind,
      actorName,
      actorImageId,
      ...text,
      at: at.getTime(),
      isRead: readAt !== null,
    },
  ];
};

type Readable = ReadonlyArray<ReturnType<typeof readNotification>[number]>;

/** Without the issues that a contractor was told about while they were shared, and with no address as a name. */
const leaveOutHidden = async (reader: FeedReader, readable: Readable): Promise<Readable> => {
  if (seesWholeIssue(reader)) {
    return readable;
  }

  const issueIds = readable.flatMap(({ source, thingId }) => (source === "issues" ? thingId : []));
  const visible = await db
    .select({
      id: issues.id,
    })
    .from(issues)
    .where(and(isVisibleIssue(reader), inArray(issues.id, issueIds)));
  const visibleIds = new Set(visible.map(({ id }) => id));

  return readable
    .filter(({ source, thingId }) => source !== "issues" || visibleIds.has(thingId))
    .map((each) => ({ ...each, actorName: each.actorName && hideEmails(each.actorName) }));
};

const isAsk = ({ kind }: Readable[number]) => TOOL_ASKS.some((asks) => asks.kind === kind);

/** What waits for the person in each tool they may use, the last to come first. */
const findAsks = async (reader: FeedReader, told: Readable): Promise<Array<AskRow>> => {
  const found = await Promise.all(
    TOOL_ASKS.map(async ({ kind, find }) => {
      const tool = findNotificationKind(kind);

      if (!tool || !hasSomePermission(reader, tool.permission)) {
        return [];
      }

      const asks = await find(reader);

      return asks.map(({ thingId, ...ask }) => ({
        ...ask,
        id: `${kind}:${thingId}`,
        source: tool.source,
        thingKey: `${tool.thingType}:${thingId}`,
        unreadIds: told.flatMap((each) =>
          each.kind === kind && each.thingId === thingId && !each.isRead ? each.id : [],
        ),
      }));
    }),
  );

  return found.flat().toSorted((a, b) => b.at - a.at);
};

/** Where each source's things open, by id. */
const findLinks = async (
  reader: FeedReader,
  readable: Readable,
): Promise<Record<NotificationSource, ReadonlyMap<string, { href: string }>>> => {
  const { estateId } = reader;
  const idsOf = (source: string) => [
    ...new Set(readable.flatMap((each) => (each.source === source ? each.thingId : []))),
  ];
  const postIds = idsOf("feed");
  const [things, posts] = await Promise.all([
    findThings(estateId, idsOf),
    postIds.length > 0 ? findReadablePosts(reader, postIds) : [],
  ]);

  return {
    ...things,
    feed: new Map(posts.map(({ id }) => [id, { href: formatPostPath(id) }])),
    // All that the bell says of one is about its comments.
    vendors: new Map(
      [...things.vendors].map(([id, { href }]) => [
        id,
        { href: permalinkHref(COMMENTS_ANCHOR, href) },
      ]),
    ),
    people: new Map(idsOf("people").map((id) => [id, { href: ESTATE_SETTINGS_PATH }])),
  };
};

/** What the comments say now, by their ids. */
const findWords = async (readable: Readable) => {
  const idsOf = (...kinds: ReadonlyArray<string>) =>
    readable.flatMap((each) => (kinds.includes(each.kind) && each.sourceId ? each.sourceId : []));
  const issueCommentIds = idsOf("issues.commented", "issues.mentioned");
  const postCommentIds = idsOf("feed.commented");
  const vendorCommentIds = idsOf("vendors.commented", "vendors.mentioned");
  const [onIssues, onPosts, onVendors] = await Promise.all([
    issueCommentIds.length > 0
      ? findCommentTexts(issueCommentIds)
      : new Map<string, Array<string>>(),
    postCommentIds.length > 0
      ? db
          .select({
            id: feedComments.id,
            text: feedComments.text,
          })
          .from(feedComments)
          .where(inArray(feedComments.id, postCommentIds))
      : [],
    vendorCommentIds.length > 0
      ? db
          .select({
            id: vendorComments.id,
            text: vendorComments.text,
          })
          .from(vendorComments)
          .where(inArray(vendorComments.id, vendorCommentIds))
      : [],
  ]);

  return new Map([
    ...[...onIssues].map(([id, texts]): [string, string] => [id, texts.at(-1) ?? ""]),
    ...[...onPosts, ...onVendors].map(({ id, text }): [string, string] => [id, text]),
  ]);
};
