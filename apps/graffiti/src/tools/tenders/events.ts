import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZTenderEventSchema = z.object({
  title: z.string(),
});

const ZVendorEventSchema = ZTenderEventSchema.extend({
  vendor: z.string(),
});

const ZVendorsEventSchema = ZTenderEventSchema.extend({
  vendors: z.array(z.string()),
});

/** How every sentence ends, for the tender's own activity to leave out. */
export const FOR_TENDER = ` for ${LINE_TARGET}`;

export const tendersEvents = defineToolEvents({
  permission: "tenders.view",
  thingType: "tender",
  kinds: {
    "tenders.opened": defineEvent(ZTenderEventSchema, () => ({
      sentence: `${LINE_ACTOR} opened a tender${FOR_TENDER}`,
    })),
    "tenders.invited": defineEvent(
      ZVendorsEventSchema,
      ({ vendors }) => ({
        sentence: `${LINE_ACTOR} invited ${vendors.length === 1 ? vendors[0] : `${vendors.length} vendors`} to bid${FOR_TENDER}`,
      }),
      {
        joining: {
          minutes: 10,
          join: (earlier, later) => ({
            ...later,
            vendors: [...earlier.vendors, ...later.vendors],
          }),
        },
      },
    ),
    "tenders.resent": defineEvent(
      ZVendorEventSchema,
      ({ vendor }) => ({
        sentence: `${LINE_ACTOR} resent ${vendor} their invite${FOR_TENDER}`,
      }),
      { isPosted: false },
    ),
    // Reported without saying who, since an event can never be changed or deleted. The tender says who has bid.
    "tenders.bid": defineEvent(ZTenderEventSchema, () => ({
      sentence: `A sealed bid came in${FOR_TENDER}`,
    })),
    "tenders.declined": defineEvent(ZVendorEventSchema, ({ vendor }) => ({
      sentence: `${vendor} declined to bid${FOR_TENDER}`,
    })),
  },
});
