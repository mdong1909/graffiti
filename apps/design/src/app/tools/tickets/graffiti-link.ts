import { defineGraffitiLink } from "../../shared/graffiti-link.ts";
import { isIssueKey, ticketHref } from "./jql.ts";

/**
 * A Jira issue's own page (`/browse/RM-1`, or under its project's issues) opens its ticket.
 * Boards, filters, and searches stay on Jira, even with an issue selected.
 */
export default defineGraffitiLink({
  service: "jira",
  map: ({ pathname }) => {
    const key = (
      /^\/(?:browse|projects\/[^/]+\/issues)\/([^/]+)\/?$/.exec(pathname)?.[1] ?? ""
    ).toUpperCase();
    return isIssueKey(key) ? { kind: "ticket", id: key, href: ticketHref(key) } : null;
  },
});
