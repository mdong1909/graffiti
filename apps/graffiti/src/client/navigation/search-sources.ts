import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import type { SearchResultBase } from "@graffiti/shared/shell/search/source.ts";
import { formatTagQuery } from "@graffiti/shared/tags/vocabulary.ts";
import type { BadgeTone } from "@graffiti/ui/Badge";
import type { MarkColor } from "@graffiti/ui/Mark";
import { TagIcon, FilePdfIcon, ImageIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { view } from "react-fate";
import type { useFateClient } from "react-fate";

import type { EstateSearch } from "~/server/fate/server";
import { resultsPath } from "~/shared/estate-search";
import type { Hit, SearchArgs } from "~/shared/estate-search";
import equipment from "~/tools/equipment/tool";
import issues from "~/tools/issues/tool";
import estateMap from "~/tools/map/tool";
import tenders from "~/tools/tenders/tool";
import vendors from "~/tools/vendors/tool";

export type SearchResult = SearchResultBase & {
  group: Hit["group"] | "Tags";
  icon: Icon;
  color: MarkColor;
  /** The one record the whole search names, as `#42` does. */
  isGoTo?: boolean;
  status?: { label: string; tone: BadgeTone } | null | undefined;
};

export const EstateSearchView = view<EstateSearch>()({
  id: true,
  total: true,
  hits: true,
  tags: true,
  counts: true,
  goTo: true,
});
export const searchRequest = (args: SearchArgs) =>
  ({ estateSearch: { args, view: EstateSearchView } }) as const;

export const getSearchSources = (access: MemberAccess | null) =>
  access ? [{ id: "estate", filters: [] }] : [];

export const displayHit = (hit: Hit): SearchResult => {
  if (hit.group === "Files") {
    return {
      ...hit,
      icon: hit.isPhoto ? ImageIcon : FilePdfIcon,
      color: hit.isPhoto ? "blue" : "red",
    };
  }
  const tool = {
    Vendors: vendors,
    Issues: issues,
    Equipment: equipment,
    Tenders: tenders,
    Map: estateMap,
  }[hit.group];
  return { ...hit, icon: tool.icon, color: tool.color };
};

export const searchSource = async (fate: ReturnType<typeof useFateClient>, query: string) => {
  const { estateSearch } = await fate.request(searchRequest({ query }), { mode: "network-only" });
  if (!estateSearch) {
    throw new Error("Search unavailable");
  }
  const { data } = await fate.readView(EstateSearchView, estateSearch);
  const tags: Array<SearchResult> = data.tags.map(({ id, name, count }) => ({
    id,
    title: name,
    subtitle: count + (count === 1 ? " result" : " results"),
    group: "Tags",
    href: resultsPath(formatTagQuery(name)),
    icon: TagIcon,
    color: "blue",
  }));
  return {
    total: data.total,
    results: [
      ...tags,
      ...data.hits.map((hit) => ({ ...displayHit(hit), isGoTo: hit.id === data.goTo })),
    ],
  };
};
