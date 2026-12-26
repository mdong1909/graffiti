import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../../tools/define-events";

const ZMemberSchema = z.object({
  title: z.string(),
});

/** What the bell tells admins about who belongs to the estate. */
export const peopleNotifications = defineToolEvents({
  permission: "people.manage",
  thingType: "person",
  kinds: {
    "people.joined": defineEvent(ZMemberSchema, () => ({
      sentence: `${LINE_ACTOR} joined the estate`,
    })),
    "people.left": defineEvent(ZMemberSchema, () => ({
      sentence: `${LINE_ACTOR} ended ${LINE_TARGET}’s membership`,
    })),
  },
});
