import { splitMentions } from "@graffiti/shared/people/textMentions.ts";
import { and, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { notifications, vendorComments } from "../../../db/schema/index";
import type { vendors } from "../../../db/schema/index";
import { findActor } from "../../server/notifications/find-actor";
import { notify } from "../../server/notifications/notify";
import { findVendorReaders } from "./find-vendor-readers.server";

type CommentNews = {
  vendor: Pick<typeof vendors.$inferSelect, "id" | "estateId" | "name">;
  /** Who did it. */
  userId: number;
  commentId: string;
};

/** Tells whoever a comment tags, and everyone else who commented on the vendor before. */
export const tellOfVendorComment = async (
  tx: Tx,
  { text, ...news }: CommentNews & { text: string },
) => {
  const tagged = await findTagged(tx, news.vendor.estateId, text);
  const authors = await tx
    .selectDistinct({
      userId: vendorComments.authorId,
    })
    .from(vendorComments)
    .where(eq(vendorComments.vendorId, news.vendor.id));
  const notice = await toNotice(tx, news);

  // Told once each: that they were tagged says more than that someone commented.
  await notify(tx, { ...notice, kind: "vendors.mentioned", userIds: tagged });
  await notify(tx, {
    ...notice,
    kind: "vendors.commented",
    userIds: authors.flatMap(({ userId }) => (tagged.includes(userId) ? [] : userId)),
  });
};

/** Tells whoever an edit tags. Someone the comment tagged already isn't told again. */
export const tellOfVendorCommentEdit = async (
  tx: Tx,
  { text, ...news }: CommentNews & { text: string },
) => {
  const tagged = await findTagged(tx, news.vendor.estateId, text);

  if (tagged.length === 0) {
    return;
  }

  const told = await tx
    .select({
      userId: notifications.userId,
    })
    .from(notifications)
    .where(
      and(eq(notifications.sourceId, news.commentId), eq(notifications.kind, "vendors.mentioned")),
    );

  await notify(tx, {
    ...(await toNotice(tx, news)),
    kind: "vendors.mentioned",
    userIds: tagged.filter((userId) => !told.some((each) => each.userId === userId)),
  });
};

/** Tells whoever wrote the comment. */
export const tellOfVendorCommentReaction = async (
  tx: Tx,
  { authorId, emoji, ...news }: CommentNews & { authorId: number; emoji: string },
) => {
  const notice = await toNotice(tx, news);

  await notify(tx, {
    ...notice,
    kind: "vendors.commentReacted",
    userIds: [authorId],
    sourceId: getReactionSourceId({ ...news, emoji }),
    data: {
      ...notice.data,
      emoji,
    },
  });
};

/** What the bell knows a reaction to a comment by. */
export const getReactionSourceId = ({
  commentId,
  userId,
  emoji,
}: {
  commentId: string;
  userId: number;
  emoji: string;
}) => `${commentId}:${userId}:${emoji}`;

const toNotice = async (tx: Tx, { vendor, userId, commentId }: CommentNews) => ({
  estateId: vendor.estateId,
  actor: await findActor(tx, userId),
  thingId: vendor.id,
  sourceId: commentId,
  data: {
    title: vendor.name,
  },
});

/** By the names `findVendorReaders` gives them, which is what the composer writes. */
const findTagged = async (tx: Tx, estateId: number, text: string) => {
  if (!text.includes("@")) {
    return [];
  }

  const people = await findVendorReaders(tx, estateId);

  return [
    ...new Set(
      splitMentions(text, people).flatMap((part) => part.people.map(({ userId }) => userId)),
    ),
  ];
};
