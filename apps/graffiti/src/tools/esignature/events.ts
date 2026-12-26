import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZContractEventSchema = z.object({
  title: z.string(),
});

export const esignatureEvents = defineToolEvents({
  permission: "esignature.view",
  thingType: "contract",
  kinds: {
    "esignature.sent": defineEvent(
      ZContractEventSchema.extend({
        signerCount: z.number(),
      }),
      ({ signerCount }) => ({
        sentence: `${LINE_ACTOR} sent ${LINE_TARGET} to ${signerCount} ${signerCount === 1 ? "signer" : "signers"}`,
      }),
    ),
    "esignature.signed": defineEvent(ZContractEventSchema, () => ({
      sentence: `${LINE_ACTOR} signed ${LINE_TARGET}`,
    })),
    "esignature.refused": defineEvent(
      ZContractEventSchema.extend({
        reason: z.string(),
      }),
      ({ reason }) => ({
        sentence: `${LINE_ACTOR} refused to sign ${LINE_TARGET}`,
        detail: reason,
      }),
    ),
    "esignature.completed": defineEvent(ZContractEventSchema, () => ({
      sentence: `Everyone has signed ${LINE_TARGET}`,
    })),
    "esignature.cancelled": defineEvent(
      ZContractEventSchema.extend({
        reason: z.string().nullable(),
      }),
      ({ reason }) => ({
        sentence: `${LINE_ACTOR} cancelled ${LINE_TARGET}`,
        detail: reason,
      }),
    ),
    "esignature.signerReplaced": defineEvent(
      ZContractEventSchema.extend({
        from: z.string(),
        to: z.string(),
      }),
      ({ from, to }) => ({
        sentence: `${LINE_ACTOR} replaced a signer of ${LINE_TARGET}`,
        detail: `${to} instead of ${from}`,
      }),
      { isPosted: false },
    ),
  },
});
