import { visitSchema as schemaForKinds } from "@graffiti/shared/presence/visits.ts";

import { isIssueKey } from "../tools/tickets/jql.ts";

/** What kinds of page Graffiti remembers someone opening. */
export const VISIT_KINDS = ["tool", "person", "team", "doc", "service", "emoji", "ticket"] as const;

export type VisitKind = (typeof VISIT_KINDS)[number];

/** How many of each kind to remember. */
export const RECENT_VISITS_REMEMBERED = 12;

/**
 * One page someone opened, as the page itself says (`usePageHead`'s `visit`) or, for a tool's
 * own pages, the tool they belong to.
 */
export interface Visit {
  kind: VisitKind;
  /**
   * A tool's href, a username, a team slug, a wiki page's id (`pages/<id>/`, TechDocs'), a
   * catalog ref (`component:default/release-manager`), a company emoji's id or a Jira issue's
   * key (`FLOW-418`).
   */
  id: string;
}

export const visitSchema = schemaForKinds(VISIT_KINDS);

/** A username or team slug, as `/~username` and `/+slug` write them. */
const HANDLE = /^[a-z0-9._-]+$/;

/** A company emoji's id, which stays the same when it's renamed. */
const EMOJI_ID = /^[0-9a-f]{20}$/;

/**
 * The visit to remember for one a browser reported, or null for one that names nothing Graffiti
 * has a page for: handles are lowercased and issue keys uppercased, each then checked, and a tool
 * must be one `isTool` knows.
 */
export function normalizeVisit(visit: Visit, isTool: (href: string) => boolean): Visit | null {
  switch (visit.kind) {
    case "tool":
      return isTool(visit.id) ? visit : null;
    case "person":
    case "team": {
      const id = visit.id.toLowerCase();
      return HANDLE.test(id) ? { kind: visit.kind, id } : null;
    }
    case "emoji":
      return EMOJI_ID.test(visit.id) ? visit : null;
    case "ticket": {
      const id = visit.id.toUpperCase();
      return isIssueKey(id) ? { kind: "ticket", id } : null;
    }
    default:
      return visit;
  }
}
