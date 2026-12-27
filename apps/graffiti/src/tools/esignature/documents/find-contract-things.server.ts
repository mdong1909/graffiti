import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, exists, inArray, isNull, sql } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes, recipients } from "../../../../db/schema/index";
import type { Thing, ThingState } from "../../define-thing";
import { formatFilePath } from "../../files/paths";

/** Where each contract opens and how signing stands, by id. It opens on its file. A deleted one has nowhere. */
export const findContractThings = async (estateId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, Thing>();
  }

  const rows = await db
    .select({
      id: envelopes.id,
      fileId: envelopeItems.fileId,
      status: envelopes.status,
      isRefused: isRefused(),
    })
    .from(envelopes)
    .innerJoin(envelopeItems, eq(envelopeItems.envelopeId, envelopes.id))
    .where(
      and(
        eq(envelopes.estateId, estateId),
        inArray(envelopes.id, [...ids]),
        isNull(envelopes.deletedAt),
      ),
    );

  return new Map(
    rows.map(({ id, fileId, status, isRefused }): [string, Thing] => [
      id,
      {
        href: formatFilePath(fileId),
        state: STATES[isRefused ? DocumentStatus.REJECTED : status],
      },
    ]),
  );
};

/** A refusal ends signing at once. The sealing job changes the contract's status later. */
const isRefused = () =>
  sql<boolean>`${exists(
    db
      .select({
        id: recipients.id,
      })
      .from(recipients)
      .where(
        and(
          eq(recipients.envelopeId, envelopes.id),
          eq(recipients.signingStatus, SigningStatus.REJECTED),
        ),
      ),
  )}`;

const STATES: Readonly<Record<DocumentStatus, ThingState | null>> = {
  [DocumentStatus.DRAFT]: null,
  [DocumentStatus.PENDING]: { label: "Out for signing", tone: "info" },
  [DocumentStatus.COMPLETED]: { label: "Completed", tone: "positive" },
  [DocumentStatus.REJECTED]: { label: "Refused", tone: "danger" },
  [DocumentStatus.CANCELLED]: { label: "Cancelled", tone: "neutral" },
};
