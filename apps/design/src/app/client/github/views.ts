import { view } from "react-fate";

import type { GitHubItem } from "../../records.ts";

/** What a GitHub link preview says: what it is, its title and where it stands. */
export const GitHubLinkView = view<GitHubItem>()({
  id: true,
  kind: true,
  repository: true,
  number: true,
  title: true,
  state: true,
  url: true,
  author: true,
});
