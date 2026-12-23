import { view } from "react-fate";

import type { WikiLinkEntity } from "../../records.ts";

/** What a wiki link preview says: the page's title and the space or site it's in. */
export const WikiLinkView = view<WikiLinkEntity>()({
  id: true,
  title: true,
  siteName: true,
  source: true,
});
