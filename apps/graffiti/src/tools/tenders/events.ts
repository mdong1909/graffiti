import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZTenderEventSchema = z.object({
  title: z.string(),
});

export const tendersEvents = defineToolEvents({
  permission: "tenders.view",
  thingType: "tender",
  kinds: {
    "tenders.opened": defineEvent(ZTenderEventSchema, () => ({
      sentence: `${LINE_ACTOR} opened a tender for ${LINE_TARGET}`,
    })),
    // Reported without an actor: who has bid is sealed until the tender closes, and an event can't be changed then.
    "tenders.bid": defineEvent(ZTenderEventSchema, () => ({
      sentence: `A sealed bid came in for ${LINE_TARGET}`,
    })),
  },
});
