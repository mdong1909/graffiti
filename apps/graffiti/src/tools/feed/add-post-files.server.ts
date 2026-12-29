import { hasSomePermission, SEE_FILES } from "@graffiti/shared/constants/permissions.ts";

import type { FateContext } from "../../server/fate/context";
import { findLinkedFileRecords } from "../files/fate.server";
import { readFilePath } from "../files/paths";
import type { FeedPostRecord } from "./find-posts.server";

export type FeedPostWithFiles = FeedPostRecord & {
  /** The ones its events open, of those the viewer may see. */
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
  const linked = posts.map((post) => ({
    post,
    fileIds: canSee ? getFileIds(post) : [],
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

const getFileIds = ({ events }: FeedPostRecord) => [
  ...new Set(events.flatMap(({ href }) => (href && readFilePath(href)) || [])),
];
