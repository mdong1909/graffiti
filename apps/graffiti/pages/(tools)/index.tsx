import { clampPage, getPageAfterResize } from "@graffiti/shared/table/rows.ts";
import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../src/client/fate/app-fate-page";
import { useSearchParams } from "../../src/client/url/use-search-params";
import { useUpdateSearchParams } from "../../src/client/url/use-update-search-params";
import { parseUrlFilters } from "../../src/client/url/use-url-filters";
import { FeedList } from "../../src/tools/feed/feed-list";
import { FEED_URL_FILTERS } from "../../src/tools/feed/filters";
import { Home } from "../../src/tools/feed/home";
import { DEFAULT_PER_PAGE } from "../../src/tools/feed/page-id";
import {
  FeedEventListView,
  FeedEventView,
  FeedPageView,
  feedRequest,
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
  const [searchParams] = useSearchParams();
  const filters = parseUrlFilters(FEED_URL_FILTERS, searchParams);

  const { files } = usePageRequest(filesRequest(), { mode });
  const refetchFiles = useRefetch(filesRequest());
  const refetchFeed = useRefetch(feedRequest(filters));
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
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const filters = parseUrlFilters(FEED_URL_FILTERS, searchParams);

  const { feed } = usePageRequest(feedRequest(filters), { mode });
  const feedPage = useView(FeedPageView, feed);
  const [items = []] = useListView(FeedEventListView, feedPage?.events);
  const events = useViews(
    FeedEventView,
    items.map(({ node }) => node),
  );

  const total = feedPage?.total ?? 0;
  const perPage = filters.perPage ?? DEFAULT_PER_PAGE;
  const page = clampPage(filters.page ?? 1, perPage, total);

  return (
    <FeedList
      events={events}
      pages={{
        page,
        perPage,
        total,
        onPageChange: (next) => updateSearchParams({ page: next }),
        onPerPageChange: (next) =>
          updateSearchParams({
            page: getPageAfterResize(page, perPage, next),
            perPage: next,
          }),
      }}
    />
  );
};
