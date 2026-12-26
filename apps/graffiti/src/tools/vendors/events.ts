import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZVendorEventSchema = z.object({
  title: z.string(),
});

export const vendorsEvents = defineToolEvents({
  permission: "vendors.view",
  thingType: "vendor",
  kinds: {
    "vendors.added": defineEvent(
      ZVendorEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} added ${LINE_TARGET}`,
      }),
      { album: "vendors" },
    ),
    "vendors.merged": defineEvent(
      ZVendorEventSchema.extend({
        /** What the one that went was called. */
        merged: z.string(),
      }),
      ({ merged }) => ({
        sentence: `${LINE_ACTOR} merged ${merged} into ${LINE_TARGET}`,
      }),
    ),
    "vendors.archived": defineEvent(
      ZVendorEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} archived ${LINE_TARGET}`,
      }),
      { album: "vendors" },
    ),
    "vendors.returned": defineEvent(
      ZVendorEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} put ${LINE_TARGET} back in the list`,
      }),
      { album: "vendors" },
    ),
  },
});
