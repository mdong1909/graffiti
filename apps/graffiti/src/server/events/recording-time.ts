import { sql } from "drizzle-orm";

/**
 * The database's clock as a row is written. `now()` is when its transaction began, so an event reported late in a long one
 * would look older than an issue's link made meanwhile, and the app's own clock can differ from the database's.
 */
export const RECORDING_TIME = sql`clock_timestamp()`;
