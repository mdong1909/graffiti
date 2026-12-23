// @ts-nocheck -- it reads records, and there is no server to type them yet

import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { view } from "react-fate";

import { PersonNameView, PersonTeamView } from "../../client/identity/views.ts";
import type { NewsFeed, NewsItem, NewsLinkPreview, NewsSeries, Viewer } from "../../records.ts";
import type { PersonWithTeam } from "../../records.ts";
import { newsFeedId, newsItemId } from "./item.ts";
import type { NewsSourceId } from "./item.ts";

/** What a row on /news shows of an item, and a featured story's card. */
export const NewsRowView = view<NewsItem>()({
  id: true,
  source: true,
  title: true,
  summary: true,
  href: true,
  originalUrl: true,
  imageUrl: true,
  publishedAt: true,
  authors: true,
  tags: true,
  wikiSpace: true,
  outlet: true,
});

/** An author Graffiti knows, as `PersonName` names them with their team. */
export const NewsAuthorView = view<PersonWithTeam>()({
  ...PersonNameView,
  ...PersonTeamView,
  id: true,
});

export const NewsAuthorListView = { items: { node: NewsAuthorView } };

/** Who wrote an item: the names its source gave, and those Graffiti knows, as people. */
export const NewsAuthorsView = view<NewsItem>()({
  id: true,
  authors: true,
  authorPeople: NewsAuthorListView,
});

/** A story on /news or the homepage's News panel, whose byline names its authors. */
export const NewsFeedRowView = view<NewsItem>()({
  ...NewsRowView,
  ...NewsAuthorsView,
  id: true,
});

export const NewsFeedRowListView = { items: { node: NewsFeedRowView } };

/** /news: every source's items, or the picked sources', and where each source stands. */
export const NewsFeedView = view<NewsFeed>()({
  id: true,
  sources: true,
  layout: true,
  series: true,
  canEdit: true,
  items: NewsFeedRowListView,
});

/** The request /news reads, for every source (empty) or the ones in `?source=`. */
export function newsFeedRequest(sources: ReadonlyArray<NewsSourceId>) {
  return { newsFeed: { id: newsFeedId(sources), view: NewsFeedView } } as const;
}

/** Everything News reads for the sources picked, for its loader and the prefetch on links to it. */
export const newsPageRequests = definePageRequests((sources: ReadonlyArray<NewsSourceId>) => ({
  feed: newsFeedRequest(sources),
}));

/** A link to another item, in an article's "More from" list. */
export const NewsLinkView = view<NewsItem>()({
  id: true,
  title: true,
  href: true,
  publishedAt: true,
});

/** One article: its row, its text and a few more from its source. */
export const NewsArticleView = view<NewsItem>()({
  ...NewsAuthorsView,
  id: true,
  source: true,
  title: true,
  summary: true,
  originalUrl: true,
  imageUrl: true,
  publishedAt: true,
  authors: true,
  tags: true,
  wikiSpace: true,
  body: true,
  related: { items: { node: NewsLinkView } },
});

/** The request an article's page reads. */
export function newsArticleRequest(source: NewsSourceId, key: string) {
  return { newsItem: { id: newsItemId(source, key), view: NewsArticleView } } as const;
}

/** Everything an article's page reads, for its loader and the prefetch on links to it. */
export const newsArticlePageRequests = definePageRequests(
  ({ source, key }: { source: NewsSourceId; key: string }) => ({
    article: newsArticleRequest(source, key),
  }),
);

/** What an admin's Add article form fills itself in from. */
export const NewsLinkPreviewView = view<NewsLinkPreview>()({
  id: true,
  title: true,
  summary: true,
  outlet: true,
  imageUrl: true,
  publishedOn: true,
  existingId: true,
  error: true,
});

/** The homepage's What shipped panel: the last week's updates by product and team. */
export const HomeShippedView = view<Viewer>()({
  id: true,
  newsShipped: true,
});

/** The homepage's This week in Cloudflare history panel. */
export const HomeHistoryView = view<Viewer>()({
  id: true,
  newsHistory: true,
});

/** A blog series' page: every post it has kept, grouped by day. */
export const NewsSeriesView = view<NewsSeries>()({
  id: true,
  name: true,
  tag: true,
  from: true,
  to: true,
  live: true,
  today: true,
  pinned: true,
  postCount: true,
  wrapUp: true,
  days: true,
  plannedDays: true,
  more: true,
});

/** The request a series' page reads. */
export function newsSeriesRequest(id: string) {
  return { newsSeries: { id, view: NewsSeriesView } } as const;
}

/** Everything a series' page reads, for its loader and the prefetch on links to it. */
export const newsSeriesPageRequests = definePageRequests((id: string) => ({
  series: newsSeriesRequest(id),
}));
