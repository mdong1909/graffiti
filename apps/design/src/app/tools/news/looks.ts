import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import {
  ArticleIcon,
  BookOpenTextIcon,
  BuildingsIcon,
  MegaphoneIcon,
  NewspaperClippingIcon,
  PlanetIcon,
  RssIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { ORIGINS } from "../../shared/origins.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";
import { confluenceUrl } from "../../shared/wiki.ts";
import { COMPANY_HUB } from "./hub.ts";
import type { NewsSourceId } from "./item.ts";

/** Where an article came from: the service it's read from, or words for a public site. */
export type NewsOriginal = { service: ServiceId } | { label: string };

/** How each source looks on /news and its articles. */
export const SOURCE_LOOKS: Record<
  NewsSourceId,
  {
    icon: Icon;
    color: ToolColor;
    /** What a note names when the source can't be read: "Couldn’t reach the changelog." */
    noun: string;
    /**
     * The article's button to where the item came from: the service it's read from, or words for
     * a public site that isn't one; null for sources with nowhere else.
     */
    original: NewsOriginal | null;
    /** Where older items are, for the foot of a source's list. */
    archive: { label: string; href: string } | null;
  }
> = {
  hub: {
    icon: BuildingsIcon,
    color: "yellow",
    noun: "the Company Hub",
    original: { service: "confluence" },
    archive: null,
  },
  wiki: {
    icon: BookOpenTextIcon,
    color: "cyan",
    noun: "Confluence",
    original: { service: "confluence" },
    archive: null,
  },
  blog: {
    icon: ArticleIcon,
    color: "orange",
    noun: "the company blog",
    original: { label: "Read on the blog" },
    archive: { label: "Older posts on the company blog", href: `${ORIGINS.blog}/` },
  },
  changelog: {
    icon: RssIcon,
    color: "indigo",
    noun: "the changelog",
    original: { label: "Read in the changelog" },
    archive: {
      label: "Older entries in the changelog",
      href: `${ORIGINS.developers}/changelog/`,
    },
  },
  press: {
    icon: NewspaperClippingIcon,
    color: "teal",
    noun: "press coverage",
    original: null,
    archive: null,
  },
  announcement: {
    icon: MegaphoneIcon,
    color: "pink",
    noun: "announcements",
    original: null,
    archive: null,
  },
  graffiti: { icon: PlanetIcon, color: "plum", noun: "Graffiti", original: null, archive: null },
};

/**
 * Where an item is in its source, from its key alone: for an article News no longer lists (a
 * post older than its feed reaches), so its page can still send the reader on.
 */
export function originalHref(source: NewsSourceId, key: string): string | null {
  switch (source) {
    case "hub":
      return confluenceUrl(COMPANY_HUB.pageId, COMPANY_HUB.space, COMPANY_HUB.title);
    case "wiki":
      return /^\d+$/.test(key) ? confluenceUrl(key) : null;
    case "blog":
      return `${ORIGINS.blog}/${encodeURIComponent(key)}/`;
    case "changelog":
      return `${ORIGINS.developers}/changelog/post/${encodeURIComponent(key)}/`;
    default:
      return null;
  }
}
