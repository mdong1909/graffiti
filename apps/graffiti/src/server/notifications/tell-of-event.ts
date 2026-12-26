import type { Tx } from "../../../db/client";
import type { events } from "../../../db/schema/index";
import { esignatureEvents } from "../../tools/esignature/events";
import { tellOfContract } from "../../tools/esignature/tell.server";
import { issuesEvents } from "../../tools/issues/events";
import { tellOfIssue } from "../../tools/issues/tell.server";
import { tendersEvents } from "../../tools/tenders/events";
import { tellOfTender } from "../../tools/tenders/tell.server";

/**
 * Tells the people an event involves, as its tool says. An event of any other tool rings nobody. `knowing` have just
 * heard the same another way.
 */
export const tellOfEvent = async (
  tx: Tx,
  event: typeof events.$inferSelect,
  knowing: ReadonlyArray<number> = [],
) => {
  switch (event.thingType) {
    case issuesEvents.thingType:
      await tellOfIssue(tx, event, knowing);
      break;
    case esignatureEvents.thingType:
      await tellOfContract(tx, event);
      break;
    case tendersEvents.thingType:
      await tellOfTender(tx, event);
      break;
    default:
  }
};
