import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";
import { vendorsEvents } from "./events";

const ZVendorSchema = z.object({
  title: z.string(),
});

/** What the bell says about vendors: only what people say about them. */
export const vendorsNotifications = defineToolEvents({
  permission: "vendors.view",
  thingType: vendorsEvents.thingType,
  kinds: {
    // What was said is read from the comment, so an edit shows and a deleted one leaves nothing here.
    "vendors.commented": defineEvent(ZVendorSchema, () => ({
      sentence: `${LINE_ACTOR} commented on ${LINE_TARGET}`,
    })),
    "vendors.mentioned": defineEvent(ZVendorSchema, () => ({
      sentence: `${LINE_ACTOR} mentioned you on ${LINE_TARGET}`,
    })),
    "vendors.commentReacted": defineEvent(
      ZVendorSchema.extend({ emoji: z.string() }),
      ({ emoji }) => ({
        sentence: `${LINE_ACTOR} reacted ${emoji} to your comment on ${LINE_TARGET}`,
      }),
    ),
  },
});
