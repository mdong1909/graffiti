import { hasSomePermission, SEE_FILES } from "@graffiti/shared/constants/permissions.ts";
import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { events, feedPostEvents } from "../../../db/schema/index";
import type { FateContext } from "../../server/fate/context";
import { filesEvents } from "../files/events";
import { findLinkedFileRecords } from "../files/fate.server";
import { readFilePath } from "../files/paths";
import type { FeedPostRecord } from "./find-posts.server";

export type FeedPostWithFiles = FeedPostRecord & {
  /** The ones its events open, and all of an album's, in the post's order. Only those the viewer may see. */
  files: Awaited<ReturnType<typeof findLinkedFileRecords>>;
};

type AddPostFilesOptions = {
  /** What is asked for of each file. Without any, no file is read. */
  fields: ReadonlyArray<string>;
};

/** The fields of a post's files among selected paths, where `path` leads to the files. */
export const getFileFields = (selected: Iterable<string>, path: "files" | "posts.files") =>
  [...selected].flatMap((field) =>
    field.startsWith(`${path}.`) ? [field.slice(path.length + 1).split(".")[0]] : [],
  );

/** Every post's files, read together. */
export const addPostFiles = async (
  ctx: FateContext,
  posts: ReadonlyArray<FeedPostRecord>,
  { fields }: AddPostFilesOptions,
): Promise<Array<FeedPostWithFiles>> => {
  // `TYPE_POLICY` guards files asked for on their own, not ones that come with a post.
  const membership = fields.length > 0 ? await ctx.getMembership() : null;
  const canSee = membership !== null && hasSomePermission(membership, SEE_FILES);
  const albums = canSee ? await findAlbumFileIds(posts) : [];
  const linked = posts.map((post) => ({
    post,
    fileIds: canSee
      ? [
          ...new Set([
            ...getFileIds(post),
            ...albums.flatMap(({ postId, fileId }) => (postId === post.id ? fileId : [])),
          ]),
        ]
      : [],
  }));
  const ids = [...new Set(linked.flatMap(({ fileIds }) => fileIds))];
  const found = ids.length > 0 ? await findLinkedFileRecords(ctx, { ids, fields }) : [];
  // The trash is on the Files page alone.
  const kept = new Map(
    found.filter(({ deletedOn }) => deletedOn === null).map((file) => [file.id, file]),
  );

  return linked.map(({ post, fileIds }) => ({
    ...post,
    files: fileIds.flatMap((id) => kept.get(id) ?? []),
  }));
};

const getFileIds = ({ events: shown }: FeedPostRecord) =>
  shown.flatMap(({ href }) => (href && readFilePath(href)) || []);

/** Every file of the albums among the posts, which show only a few of theirs. The last uploaded first, as they do. */
const findAlbumFileIds = async (posts: ReadonlyArray<FeedPostRecord>) => {
  const albumIds = posts.flatMap(({ id, album }) => (album === null ? [] : id));

  return albumIds.length === 0
    ? []
    : await db
        .select({
          postId: feedPostEvents.postId,
          fileId: events.thingId,
        })
        .from(feedPostEvents)
        .innerJoin(events, eq(events.id, feedPostEvents.eventId))
        .where(
          and(
            inArray(feedPostEvents.postId, albumIds),
            eq(events.thingType, filesEvents.thingType),
          ),
        )
        .orderBy(desc(events.createdAt), desc(events.id));
};
