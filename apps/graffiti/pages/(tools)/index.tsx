import { useHead } from "@void/react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { PageClientProps } from "void/routes";

import { AppFatePage } from "../../src/client/fate/app-fate-page";
import { NAVIGATED_PAGE } from "../../src/shared/fate-page";
import { FeedList } from "../../src/tools/feed/feed-list";
import { Home } from "../../src/tools/feed/home";
import {
  FeedPostListView,
  FeedPostView,
  feedRequest,
  FeedView,
  homePageRequests,
} from "../../src/tools/feed/views";
import { SEARCH_PARAM } from "../../src/tools/files/paths";
import { useFilesPage } from "../../src/tools/files/use-files-page";
import type { FileRow } from "../../src/tools/files/views";
import type { Props } from "./index.server";

export const prefetch = homePageRequests.prefetch();

// The files were at this address, and only the loader sends a search saved then on to them.
export const clientProps: PageClientProps<"/"> = ({ query }) =>
  query[SEARCH_PARAM] === undefined ? NAVIGATED_PAGE : undefined;

export default function HomePage(page: Props) {
  useHead({ title: "Home" });

  return (
    <AppFatePage {...page} record="home">
      {(mode) => <HomeContent mode={mode} />}
    </AppFatePage>
  );
}

const HomeContent = ({ mode }: { mode: FatePageMode }) => {
  const { files, categories, refetch: refetchFiles } = useFilesPage(mode);
  const refetchFeed = useRefetch(feedRequest());

  return (
    <Home
      files={files}
      categories={categories}
      onChanged={async () => {
        // What was done to a file is news too.
        await Promise.all([refetchFiles(), refetchFeed()]);
      }}
    >
      {(openFile) => <HomeFeed mode={mode} files={files} onOpenFile={openFile} />}
    </Home>
  );
};

type HomeFeedProps = {
  mode: FatePageMode;
  files: ReadonlyArray<FileRow>;
  onOpenFile: (id: string) => void;
};

const HomeFeed = ({ mode, files, onOpenFile }: HomeFeedProps) => {
  const { feed } = usePageRequest(feedRequest(), { mode });
  const feedView = useView(FeedView, feed);
  const [items = [], loadNext] = useListView(FeedPostListView, feedView?.posts);
  const posts = useViews(
    FeedPostView,
    items.map(({ node }) => node),
  );

  if (!feedView) {
    return null;
  }

  return (
    <FeedList
      posts={posts}
      loadMore={loadNext}
      reading={feedView}
      files={files}
      onOpenFile={onOpenFile}
    />
  );
};
