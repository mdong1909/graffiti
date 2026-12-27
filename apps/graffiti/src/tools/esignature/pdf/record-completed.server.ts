import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import type { Tx } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { recordEvent } from "../../../server/events/record-event";

/**
 * Reports that everyone has signed. `previousStatus` is the envelope's before this sealing: one that was completed
 * already is only being sealed again, by an admin or by a step that ran twice.
 */
export const recordCompleted = async (
  tx: Tx,
  { envelopeId, previousStatus }: { envelopeId: string; previousStatus: DocumentStatus },
) => {
  if (previousStatus === DocumentStatus.COMPLETED) {
    return;
  }

  const [envelope] = await tx
    .select({
      estateId: envelopes.estateId,
      title: envelopes.title,
    })
    .from(envelopes)
    .where(eq(envelopes.id, envelopeId));

  await recordEvent(tx, {
    kind: "esignature.completed",
    estateId: envelope.estateId,
    actor: null,
    thingId: envelopeId,
    data: {
      title: envelope.title,
    },
  });
};
