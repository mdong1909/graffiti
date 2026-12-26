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
import { OPEN_FILE_PARAM, SEARCH_PARAM } from "../../src/tools/files/paths";
import { BriefFileView } from "../../src/tools/files/views";
import type { Props } from "./index.server";

export const prefetch = homePageRequests.prefetch(
  ({ url }) => url.searchParams.get(OPEN_FILE_PARAM) ?? undefined,
);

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
  const { feed } = usePageRequest(feedRequest(), { mode });
  const refetch = useRefetch(feedRequest());
  const feedView = useView(FeedView, feed);
  const [items = [], loadNext] = useListView(FeedPostListView, feedView?.posts);
  const posts = useViews(
    FeedPostView,
    items.map(({ node }) => node),
  );
  const files = useViews(
    BriefFileView,
    posts.flatMap((post) => getNodes(post.files)),
  );

  return (
    <Home
      files={files}
      onChanged={async () => {
        await refetch();
      }}
    >
      {(openFile) =>
        feedView && (
          <FeedList
            posts={posts}
            loadMore={loadNext}
            reading={feedView}
            files={files}
            onOpenFile={openFile}
          />
        )
      }
    </Home>
  );
};

/** None for null, which a server from before posts had files answers while a deploy goes out. */
const getNodes = <Node,>(list: { items: ReadonlyArray<{ node: Node }> } | null) =>
  list?.items.map(({ node }) => node) ?? [];
