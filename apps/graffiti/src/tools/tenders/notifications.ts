import { LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";
import { tendersEvents } from "./events";

const { kinds } = tendersEvents;

/** What the bell says about tenders. */
export const tendersNotifications = defineToolEvents({
  permission: tendersEvents.permission,
  thingType: tendersEvents.thingType,
  kinds: {
    "tenders.bid": kinds["tenders.bid"],
    "tenders.declined": kinds["tenders.declined"],
    "tenders.closed": defineEvent(z.object({ title: z.string() }), () => ({
      sentence: `The tender for ${LINE_TARGET} has closed`,
    })),
  },
});
