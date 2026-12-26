import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZMapEventSchema = z.object({
  title: z.string(),
});

// Only imports, kept as a record and not posted on home. An event can never be deleted, so where a camera is and what a note says stay out of them.
export const mapEvents = defineToolEvents({
  permission: "map.view",
  thingType: "map",
  kinds: {
    "map.imported": defineEvent(
      ZMapEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} imported ${LINE_TARGET}`,
      }),
      { isPosted: false },
    ),
    "map.replaced": defineEvent(
      ZMapEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} replaced ${LINE_TARGET}`,
      }),
      { isPosted: false },
    ),
  },
});
