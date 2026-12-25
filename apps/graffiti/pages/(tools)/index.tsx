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
} from "../../src/tools/feed/views";
import { FileListView, FileView, filesRequest, FilesPageView } from "../../src/tools/files/views";
import type { Props } from "./index.server";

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
  const { files } = usePageRequest(filesRequest(), { mode });
  const refetchFiles = useRefetch(filesRequest());
  const refetchFeed = useRefetch(feedRequest());
  const page = useView(FilesPageView, files);
  const [items = []] = useListView(FileListView, page?.files);
  const rows = useViews(
    FileView,
    items.map(({ node }) => node),
  );

  return (
    <Home
      files={rows}
      areas={page?.areas ?? []}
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
