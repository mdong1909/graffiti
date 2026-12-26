import { sql } from "drizzle-orm";

import { events } from "../../../db/schema/index";

/** One thing of an album. A piece of equipment can have several items, and what's reported says which. */
export const ALBUM_THING = sql`(${events.thingId}, ${events.data} ->> 'itemId')`;
