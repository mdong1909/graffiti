import { and, countDistinct, desc, eq, ne } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { events, feedComments, feedPostEvents } from "../../../db/schema/index";
import type { feedPosts } from "../../../db/schema/index";
import { findActor } from "../../server/notifications/find-actor";
import { notify } from "../../server/notifications/notify";
import { findEventKind } from "../events";
import { ALBUM_THING } from "./album-thing.server";
import { nameAlbum } from "./name-album";

type Response = {
  post: typeof feedPosts.$inferSelect;
  /** Who responded. */
  userId: number;
};

/** Tells whoever the post is about, and everyone who commented on it before. */
export const tellOfComment = async (
  tx: Tx,
  { post, userId, commentId }: Response & { commentId: string },
) => {
  const { actorId, title } = await findHeadline(tx, post);
  const authors = await tx
    .selectDistinct({
      userId: feedComments.authorId,
    })
    .from(feedComments)
    .where(eq(feedComments.postId, post.id));

  await notify(tx, {
    kind: "feed.commented",
    estateId: post.estateId,
    userIds: [...toList(actorId), ...authors.map((author) => author.userId)],
    actor: await findActor(tx, userId),
    thingId: post.id,
    sourceId: commentId,
    data: {
      title,
    },
  });
};

/** Tells whoever the post is about. */
export const tellOfReaction = async (
  tx: Tx,
  { post, userId, emoji, sourceId }: Response & { emoji: string; sourceId: string },
) => {
  const { actorId, title } = await findHeadline(tx, post);

  await notify(tx, {
    kind: "feed.reacted",
    estateId: post.estateId,
    userIds: toList(actorId),
    actor: await findActor(tx, userId),
    thingId: post.id,
    sourceId,
    data: {
      title,
      emoji,
    },
  });
};

/** Tells whoever wrote the comment. */
export const tellOfCommentReaction = async (
  tx: Tx,
  {
    post,
    userId,
    authorId,
    emoji,
    sourceId,
  }: Response & { authorId: number; emoji: string; sourceId: string },
) => {
  const { title } = await findHeadline(tx, post);

  await notify(tx, {
    kind: "feed.commentReacted",
    estateId: post.estateId,
    userIds: [authorId],
    actor: await findActor(tx, userId),
    thingId: post.id,
    sourceId,
    data: {
      title,
      emoji,
    },
  });
};

const toList = (id: number | null) => (id === null ? [] : [id]);

/** Who did what the post shows first, and what the post is about: "Lift contract", or "5 files" for an album. */
const findHeadline = async (tx: Tx, post: Response["post"]) => {
  const [first] = await tx
    .select({
      kind: events.kind,
      actorId: events.actorId,
      data: events.data,
    })
    .from(feedPostEvents)
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    // An issue's comments are shown under its post, not as what happened.
    .where(and(eq(feedPostEvents.postId, post.id), ne(events.kind, "issues.commented")))
    .orderBy(desc(events.createdAt), desc(events.id))
    .limit(1);
  const [{ count }] = await tx
    .select({
      count: countDistinct(ALBUM_THING),
    })
    .from(feedPostEvents)
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    .where(eq(feedPostEvents.postId, post.id));

  return {
    actorId: first?.actorId ?? null,
    title:
      (first &&
        (nameAlbum(post, { kind: first.kind, count }) ??
          findEventKind(first.kind)?.definition.read(first.data)?.title)) ??
      "a post",
  };
};
