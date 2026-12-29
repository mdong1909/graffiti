import { and, eq, inArray, or, sql } from "drizzle-orm";

import { events } from "../../../db/schema/index";
import { SHARED_KINDS } from "./events";

/**
 * Matches what a contractor may read of the events of an issue they can see. Another kind isn't theirs until it's in
 * `SHARED_KINDS`: one that tells of a tender, a bid, signing or another vendor never is.
 */
export const isSharedEvent = () =>
  or(
    inArray(events.kind, [...SHARED_KINDS]),
    // From before `isFile` was kept, it could name anything.
    and(eq(events.kind, "issues.linked"), sql`${events.data} ->> 'isFile' = 'true'`),
  );
