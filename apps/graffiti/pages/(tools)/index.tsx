import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../src/client/fate/app-fate-page";
import { FeedList } from "../../src/tools/feed/feed-list";
import { Home } from "../../src/tools/feed/home";
import {
  FeedEventListView,
  FeedEventView,
  feedRequest,
  FeedView,
  homePageRequests,
} from "../../src/tools/feed/views";
import { useFilesPage } from "../../src/tools/files/use-files-page";
import type { Props } from "./index.server";

export const prefetch = homePageRequests.prefetch();

export default function HomePage({ timeZone, renderedAt, ...page }: Props) {
  return (
    <TimeProvider clock={{ timeZone }} renderedAt={renderedAt}>
      <AppFatePage {...page} record="home">
        {(mode) => <HomeContent mode={mode} />}
      </AppFatePage>
    </TimeProvider>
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
      <HomeFeed mode={mode} />
    </Home>
  );
};

const HomeFeed = ({ mode }: { mode: FatePageMode }) => {
  const { feed } = usePageRequest(feedRequest(), { mode });
  const feedView = useView(FeedView, feed);
  const [items = [], loadNext] = useListView(FeedEventListView, feedView?.events);
  const events = useViews(
    FeedEventView,
    items.map(({ node }) => node),
  );

  return <FeedList events={events} loadMore={loadNext} />;
};
