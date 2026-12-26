import { LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";
import { esignatureEvents } from "./events";

const { kinds } = esignatureEvents;

/** What the bell says about contracts. */
export const esignatureNotifications = defineToolEvents({
  permission: esignatureEvents.permission,
  thingType: esignatureEvents.thingType,
  kinds: {
    "esignature.yourTurn": defineEvent(z.object({ title: z.string() }), () => ({
      sentence: `It’s your turn to sign ${LINE_TARGET}`,
    })),
    "esignature.expired": defineEvent(
      z.object({
        title: z.string(),
        signer: z.string(),
      }),
      ({ signer }) => ({
        sentence: `Time to sign ${LINE_TARGET} ran out`,
        detail: `${signer} hasn’t signed`,
      }),
    ),
    "esignature.signed": kinds["esignature.signed"],
    "esignature.refused": kinds["esignature.refused"],
    "esignature.completed": kinds["esignature.completed"],
    "esignature.cancelled": kinds["esignature.cancelled"],
  },
});
