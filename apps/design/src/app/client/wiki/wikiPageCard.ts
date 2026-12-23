import type { GraffitiWikiCard } from "@graffiti/shared/connect/cards.ts";

import { wikiSource } from "./wikiSource.ts";

/**
 * A wiki page as the card other apps draw from a Graffiti answer: `WikiCard` draws it here, and
 * Graffiti's server sends it in a `cards` map, so both say the same thing.
 */
export function wikiPageCard(
  id: string,
  url: string,
  page: { title: string; siteName: string | null },
): GraffitiWikiCard {
  return {
    kind: "wiki",
    id,
    title: page.title,
    summary: null,
    facts: [],
    url,
    state: null,
    source: wikiSource(id).service === "confluence" ? "confluence" : "techdocs",
    space: page.siteName,
  };
}
