import { hasPermission } from "@graffiti/shared/constants/permissions.ts";

import type { FateContext } from "../../server/fate/context";
import { findFileRecords } from "../files/fate.server";
import { readFilePath } from "../files/paths";
import type { FeedPostRecord } from "./find-posts.server";

export type FeedPostWithFiles = FeedPostRecord & {
  /** The ones its events open, of those the viewer may see. */
  files: Awaited<ReturnType<typeof findFileRecords>>;
};

type AddPostFilesOptions = {
  isAskedFor: boolean;
};

/** Every post's files, read together. */
export const addPostFiles = async (
  ctx: FateContext,
  posts: ReadonlyArray<FeedPostRecord>,
  { isAskedFor }: AddPostFilesOptions,
): Promise<Array<FeedPostWithFiles>> => {
  // `TYPE_POLICY` guards files asked for on their own, not ones that come with a post.
  const membership = isAskedFor ? await ctx.getMembership() : null;
  const canSee = membership !== null && hasPermission(membership, "files.view");
  const linked = posts.map((post) => ({
    post,
    fileIds: canSee ? getFileIds(post) : [],
  }));
  const ids = [...new Set(linked.flatMap(({ fileIds }) => fileIds))];
  const found = ids.length > 0 ? await findFileRecords(ctx, ids) : [];
  // The trash is on the Files page alone.
  const kept = new Map(
    found.filter(({ deletedOn }) => deletedOn === null).map((file) => [file.id, file]),
  );

  return linked.map(({ post, fileIds }) => ({
    ...post,
    files: fileIds.flatMap((id) => kept.get(id) ?? []),
  }));
};

const getFileIds = ({ events }: FeedPostRecord) => [
  ...new Set(events.flatMap(({ href }) => (href && readFilePath(href)) || [])),
];
