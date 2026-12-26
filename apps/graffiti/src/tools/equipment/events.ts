import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZEquipmentEventSchema = z.object({
  title: z.string(),
});

/** One item of a tile, or all of it when it names none. */
const ZItemEventSchema = ZEquipmentEventSchema.extend({
  itemId: z.string().nullable().optional(),
});

const ZItemsEventSchema = ZEquipmentEventSchema.extend({
  count: z.number(),
});

export const equipmentEvents = defineToolEvents({
  permission: "equipment.view",
  thingType: "equipment",
  kinds: {
    "equipment.added": defineEvent(
      ZEquipmentEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} added ${LINE_TARGET}`,
      }),
      { album: "pieces of equipment" },
    ),
    "equipment.itemsAdded": defineEvent(
      ZItemsEventSchema,
      ({ count }) => ({
        sentence: `${LINE_ACTOR} added ${count} to ${LINE_TARGET}`,
      }),
      {
        joining: {
          join: (earlier, later) => ({
            ...later,
            count: earlier.count + later.count,
          }),
        },
      },
    ),
    "equipment.replaced": defineEvent(
      ZItemEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} replaced ${LINE_TARGET}`,
      }),
      { album: "pieces of equipment" },
    ),
    "equipment.retired": defineEvent(
      ZItemEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} retired ${LINE_TARGET}`,
      }),
      { album: "pieces of equipment" },
    ),
    "equipment.returned": defineEvent(
      ZItemEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} put ${LINE_TARGET} back in use`,
      }),
      { album: "pieces of equipment" },
    ),
  },
});
