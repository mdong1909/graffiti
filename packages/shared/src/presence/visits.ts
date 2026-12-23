import { z } from "zod";

/**
 * One thing someone opened, as the page itself says: a person, a team, a thread. Apps keep the
 * newest of each kind (`defineVisits` in `@graffiti/server/presence/visitsServer`) for their Recent lists.
 */
export interface Visit<Kind extends string = string> {
  kind: Kind;
  /** Its id within its kind: a username, a team's slug, a thread's id. */
  id: string;
}

/** The schema for a visit a browser reports, of one of the app's `kinds`. */
export function visitSchema<const Kind extends string>(kinds: readonly [Kind, ...Array<Kind>]) {
  return z.object({ kind: z.enum(kinds), id: z.string().min(1).max(200) });
}

/** A visit as one string, for effects that should only run when it really changes. */
export function visitKey(visit: Visit | null | undefined): string | null {
  return visit ? `${visit.kind}:${visit.id}` : null;
}
