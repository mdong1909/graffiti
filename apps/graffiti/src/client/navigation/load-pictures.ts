import { ALBUM_SIZE } from "@graffiti/ui/posts/PostPicture";
import type { useFateClient } from "react-fate";

import { findPicturedFiles } from "~/tools/feed/pictured-files";
import { FeedPostView, feedRequest, FeedView } from "~/tools/feed/views";
import { getFilePicturePath } from "~/tools/files/file-picture";
import { keepPicture } from "~/tools/files/kept-pictures";
import { formatTilePicturePath } from "~/tools/files/paths";
import { BriefFileView, filesRequest, FilesPageView, FileView } from "~/tools/files/views";

/** A tall screen of tiles. */
const TILE_COUNT = 36;

const POST_COUNT = 5;

type FateClient = ReturnType<typeof useFateClient>;

/** Files' tiles. */
export const loadFiles = async (fate: FateClient) => {
  const { files: ref } = await fate.request(filesRequest());

  if (!ref) {
    return;
  }

  const { data: page } = await fate.readView(FilesPageView, ref);
  const files = await Promise.all(
    page.files.items.map(async ({ node }) => (await fate.readView(FileView, node)).data),
  );

  for (const { pdfId } of files
    .filter(({ deletedOn, hasPreview }) => deletedOn === null && hasPreview)
    .slice(0, TILE_COUNT)) {
    keepPicture(formatTilePicturePath(pdfId));
  }
};

/** Home's first posts. */
export const loadHome = async (fate: FateClient) => {
  const { feed: ref } = await fate.request(feedRequest());

  if (!ref) {
    return;
  }

  const { data: feed } = await fate.readView(FeedView, ref);

  for (const { node } of feed.posts.items.slice(0, POST_COUNT)) {
    const { data: post } = await fate.readView(FeedPostView, node);
    const files = await Promise.all(
      (post.files?.items ?? []).map(
        async (item) => (await fate.readView(BriefFileView, item.node)).data,
      ),
    );

    for (const file of findPicturedFiles(post.events, files).slice(0, ALBUM_SIZE)) {
      const path = getFilePicturePath(file);

      if (path) {
        keepPicture(path);
      }
    }
  }
};
