import { sql } from "drizzle-orm";

import { tenders } from "../../../db/schema/index";

/**
 * Whether a tender has closed, by the database's clock: the same one the `refuse_late_bid` trigger reads, so a bid can
 * never be open to the estate while its vendor can still change it.
 */
export const isClosed = sql<boolean>`${tenders.closesAt} <= clock_timestamp()`;
