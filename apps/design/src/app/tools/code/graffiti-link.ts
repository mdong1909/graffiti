import { defineGraffitiLink } from "../../shared/graffiti-link.ts";
import { mergeRequestHref, mergeRequestRef, parseCodePath } from "./gitlab.ts";
import type { CodeTarget } from "./gitlab.ts";

/**
 * A GitLab merge request, any of its tabs included, opens its page in Code. Repositories stay on
 * GitLab: a group's link looks like a project's, and Code would call it missing.
 */
export default defineGraffitiLink({
  service: "gitlab",
  map: ({ pathname }) => {
    let target: CodeTarget | null;
    try {
      target = parseCodePath(pathname);
    } catch {
      return null;
    }
    return target?.kind === "mergeRequest"
      ? { kind: "merge-request", id: mergeRequestRef(target), href: mergeRequestHref(target) }
      : null;
  },
});
