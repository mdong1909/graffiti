import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, ne } from "drizzle-orm";

import { db } from "../../../../db/client";
import type { Tx } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";
import { deleteDraftEnvelopeItem } from "./delete-envelope-item.server";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";

type DraftOfFile = {
  envelopeId: string;
  envelopeItemId: string;
};

/** The draft request a file is in, which is one at most. */
export const findDraftOfFile = async (fileId: string): Promise<DraftOfFile | undefined> => {
  const [draft] = await db
    .select({
      envelopeId: envelopes.id,
      envelopeItemId: envelopeItems.id,
    })
    .from(envelopeItems)
    .innerJoin(envelopes, eq(envelopes.id, envelopeItems.envelopeId))
    .where(and(eq(envelopeItems.fileId, fileId), eq(envelopes.status, DocumentStatus.DRAFT)))
    .limit(1);

  return draft;
};

/** Whether a file is or was in a request, whatever came of it. */
export const isFileInRequest = async (tx: Tx, fileId: string) => {
  const items = await tx
    .select({
      id: envelopeItems.id,
    })
    .from(envelopeItems)
    .where(eq(envelopeItems.fileId, fileId))
    .limit(1);

  return items.length > 0;
};

/**
 * Takes a file out of a draft, which goes too when it was the only one: nothing would be left to sign. It locks the
 * envelope, so it must be the first statement of the transaction. It gives the id of the file's working copy, to
 * discard after the commit.
 */
export const takeFileOutOfDraft = async (
  tx: Tx,
  {
    envelopeId,
    envelopeItemId,
    user,
    requestMetadata,
  }: DraftOfFile & {
    user: { id: number; name: string | null; email: string };
    requestMetadata: ApiRequestMetadata;
  },
) => {
  await lockDraftEnvelope(tx, envelopeId);

  const others = await tx
    .select({
      id: envelopeItems.id,
    })
    .from(envelopeItems)
    .where(and(eq(envelopeItems.envelopeId, envelopeId), ne(envelopeItems.id, envelopeItemId)))
    .limit(1);

  const documentDataId = await deleteDraftEnvelopeItem(tx, {
    envelopeId,
    envelopeItemId,
    user,
    apiRequestMetadata: requestMetadata,
  });

  if (others.length === 0) {
    await tx.delete(envelopes).where(eq(envelopes.id, envelopeId));
  }

  return documentDataId;
};
