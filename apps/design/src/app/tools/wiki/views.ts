// @ts-nocheck -- it reads records, and there is no server to type them yet

import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import { PersonAvatarView, PersonNameView, PersonRowView } from "../../client/identity/views.ts";
import type { DocComment, DocPage, Team, Viewer, WikiEdits, WikiSpace } from "../../records.ts";
import { wikiEditsId } from "../../shared/wiki-edits.ts";
import type { WikiEditsOwner } from "../../shared/wiki-edits.ts";
import { formatWikiId } from "../../shared/wiki.ts";
import type { WikiPath } from "../../shared/wiki.ts";
import { CatalogEntityRowView } from "../services/views.ts";

/** A wiki page's likes and comments, for `PageStats` wherever the page is shown. */
export const PageStatsView = view<DocPage>()({
  id: true,
  likeCount: true,
  commentCount: true,
});

/** A wiki page in a list: its title, where it is, and its likes and comments. */
export const DocRowView = view<DocPage>()({
  ...PageStatsView,
  id: true,
  title: true,
  siteId: true,
  spaceKey: true,
  siteName: true,
});

/** A page in a list that says who edited it last, and when. */
export const DocEditRowView = view<DocPage>()({
  ...DocRowView,
  id: true,
  siteId: true,
  siteName: true,
  editedBy: true,
  editor: { ...PersonAvatarView, ...PersonNameView },
  updatedAt: true,
});

export const DocRowListView = { items: { node: DocRowView } };
export const DocEditRowListView = { items: { node: DocEditRowView } };

/** Everything a wiki page shows, TechDocs or Confluence. */
export const DocPageView = view<DocPage>()({
  id: true,
  siteId: true,
  spaceKey: true,
  title: true,
  markdown: true,
  headings: true,
  editUrl: true,
  sourceUrl: true,
  source: true,
  updatedAt: true,
  editedBy: true,
  editor: PersonNameView,
  siteName: true,
  sitePages: true,
  builtAt: true,
  entity: CatalogEntityRowView,
  ...PageStatsView,
  likedBy: true,
});

/** The contents beside a wiki page, kept in place while the next page in them loads. */
export const DocContentsView = view<DocPage>()({
  id: true,
  siteId: true,
  siteName: true,
  sitePages: true,
  entity: CatalogEntityRowView,
});

/** The contents beside a space's home page. */
export const SpaceContentsView = view<WikiSpace>()({ id: true, home: DocContentsView });

export const PersonRowListView = { items: { node: PersonRowView } };

/** A Confluence space's page: its home page, what changed in it lately, and who works in it. */
export const SpacePageView = view<WikiSpace>()({
  id: true,
  name: true,
  description: true,
  url: true,
  home: DocPageView,
  recentEdits: DocEditRowListView,
  people: PersonRowListView,
});

/** The space a Wiki section links to for the rest. */
export const WikiEditsSpaceView = view<WikiSpace>()({ id: true, name: true, homeId: true });

/** Pages someone or a team edited last, for the Wiki sections of profiles and team pages. */
export const WikiEditsView = view<WikiEdits>()({
  id: true,
  pages: DocRowListView,
  space: WikiEditsSpaceView,
});

/** The Wiki section of someone's profile or a team's page (`WikiEdits`). */
export function wikiEditsRequest(owner: WikiEditsOwner) {
  return { wikiEdits: { id: wikiEditsId(owner), view: WikiEditsView } } as const;
}

/** One comment on a Confluence page. */
export const DocCommentView = view<DocComment>()({
  id: true,
  parentId: true,
  authorName: true,
  authorUsername: true,
  author: PersonRowView,
  createdAt: true,
  markdown: true,
  inline: true,
  selection: true,
  resolved: true,
});

export const DocCommentListView = { items: { node: DocCommentView } };

/** A Confluence page's comments, requested once the page itself is showing. */
export const DocCommentsView = view<DocPage>()({
  id: true,
  comments: DocCommentListView,
});

/** What a team owns, for its docs on the Wiki page. */
export const TeamDocsView = view<Team>()({ id: true, name: true, owns: true });

/**
 * The Wiki page before a search: pages the viewer opened lately, what's popular this week,
 * what their teammates edited, and the docs their team publishes.
 */
export const DocsHomeView = view<Viewer>()({
  id: true,
  team: TeamDocsView,
  wikiRecent: DocRowListView,
  wikiPopular: DocEditRowListView,
  teamWikiEdits: DocEditRowListView,
});

/** Everything the Wiki page reads before a search, for its loader and the prefetch on links to it. */
export const wikiHomePageRequests = definePageRequests(() => ({
  home: { viewer: { view: DocsHomeView } },
}));

/** The request a wiki page reads. */
export function docPageRequest(id: string) {
  return { docPage: { id, view: DocPageView } } as const;
}

/** The request a Confluence space's page reads. */
export function wikiSpaceRequest(space: string) {
  return { wikiSpace: { id: space, view: SpacePageView } } as const;
}

/**
 * Everything a wiki page or a Confluence space's page reads, for its loader and the prefetch on
 * links to it.
 */
export const wikiPageRequests = definePageRequests((wiki: WikiPath) => ({
  space: wiki.source === "space" ? wikiSpaceRequest(wiki.space) : null,
  page: wiki.source === "space" ? null : docPageRequest(formatWikiId(wiki)),
}));
