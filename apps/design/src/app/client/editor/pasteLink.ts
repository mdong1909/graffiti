/**
 * What a link pasted into Graffiti's editor becomes, read by the same kinds as typing and the `@`
 * picker (`REFERENCE_KINDS`). A kind with an island (a GitHub pull request, a wiki page, a
 * Graffiti profile or team) becomes that island, the same one `linkReferences` writes for a bare
 * link. A Jira issue or a GitLab merge request or issue, which have no island yet, becomes a link
 * labeled as it would be typed (`RM-1234`, `group/project!12`), still pointing where it pointed.
 * Anything else stays a plain link.
 */
import type { PastedLink } from "@graffiti/ui/markdown/editorPaste";

import { recognizeUrl } from "../../shared/reference-kinds.ts";

/** What `url` becomes when pasted, given Graffiti's own origin; null for a plain link. */
export function pasteLink(url: string, origin: string): PastedLink | null {
  const found = recognizeUrl(url, origin);
  if (!found) {
    return null;
  }
  const kind = kindOf(found.subtitle, url);
  if (found.island) {
    return { island: found.island, label: found.label, attrs: found.attrs, kind };
  }
  // Still pointing where it pointed (a comment, a board, a merge request's diffs).
  return { href: url, text: found.label, kind };
}

/**
 * What the link toolbar's Show as names it: the kind, or for GitHub, which of the two its
 * address says, since a typed `owner/repo#12` can't tell a pull request from an issue but a link can.
 */
function kindOf(subtitle: string, url: string): string {
  if (subtitle === "GitHub pull request or issue") {
    return /\/pull\/\d+/.test(url) ? "GitHub pull request" : "GitHub issue";
  }
  return subtitle;
}
