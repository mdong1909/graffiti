import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { DocumentStatus, EnvelopeType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import { PDF } from "@libpdf/core";
import { and, asc, eq, isNull } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";
import { putFileServerSide } from "../../../server/upload/put-file";
import { addSignedPdf, deleteUnusedObjects } from "../../files/add-file.server";
import type { TFileCompletedEnvelopeJobDefinition } from "./file-completed-envelope.server";

/** Copies a completed contract's sealed PDFs and adds each to the estate's files. */
export const run = async ({
  payload: { envelopeId },
  io,
}: {
  payload: TFileCompletedEnvelopeJobDefinition;
  io: JobRunIO;
}) => {
  const itemIds = await io.runTask("find-files", async () => {
    const envelope = await loadCompletedEnvelope(envelopeId);

    return (envelope?.envelopeItems ?? [])
      .filter(({ fileId }) => fileId === null)
      .map(({ id }) => id);
  });

  if (itemIds.length === 0) {
    return;
  }

  const copies: Array<SealedCopy> = [];

  for (const itemId of itemIds) {
    copies.push(await io.runTask(`copy-${itemId}`, async () => await copySealedPdf(itemId)));
  }

  await io.runTask("file", async () => {
    const envelope = await loadCompletedEnvelope(envelopeId);

    // Without one, it was erased since the copies were made.
    if (envelope) {
      for (const copy of copies) {
        await fileCopy(envelope, copy);
      }
    }

    // This step can run again after it has filed them, so only what no file uses may go.
    await deleteUnusedObjects(copies.map(({ storageKey }) => storageKey));
  });
};

type SealedCopy = {
  itemId: string;
  storageKey: string;
  contentPageCount: number;
};

/** Files one PDF, unless another run already has. */
const fileCopy = async (
  envelope: NonNullable<Awaited<ReturnType<typeof loadCompletedEnvelope>>>,
  { itemId, storageKey, contentPageCount }: SealedCopy,
) =>
  await db.transaction(async (tx) => {
    const [item] = await tx
      .select({
        title: envelopeItems.title,
      })
      .from(envelopeItems)
      .where(and(eq(envelopeItems.id, itemId), isNull(envelopeItems.fileId)))
      .for("update");

    if (!item) {
      return;
    }

    const fileId = await addSignedPdf(tx, {
      teamId: envelope.teamId,
      uploadedById: envelope.userId,
      name: envelope.envelopeItems.length === 1 ? envelope.title : removePdfExtension(item.title),
      signedAt: envelope.completedAt ?? envelope.updatedAt,
      vendorName: getVendorName(envelope.recipients),
      storageKey,
      contentPageCount,
    });

    await tx
      .update(envelopeItems)
      .set({
        fileId,
      })
      .where(eq(envelopeItems.id, itemId));
  });

/**
 * The one signer from outside the estate. With none or several it isn't clear who the vendor is, so a person says.
 */
const getVendorName = (recipients: ReadonlyArray<Recipient>) => {
  const outsiders = recipients.filter(
    ({ role, userId }) => role === RecipientRole.SIGNER && userId === null,
  );

  return outsiders.length === 1 ? outsiders[0].name.trim() || null : null;
};

const loadCompletedEnvelope = async (envelopeId: string) =>
  await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.id, envelopeId),
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      eq(envelopes.status, DocumentStatus.COMPLETED),
    ),
    with: {
      recipients: true,
      envelopeItems: {
        orderBy: asc(envelopeItems.order),
      },
    },
  });

const copySealedPdf = async (itemId: string) => {
  const item = await db.query.envelopeItems.findFirst({
    where: eq(envelopeItems.id, itemId),
    with: {
      documentData: true,
    },
  });

  if (!item) {
    throw new Error(`Envelope item ${itemId} not found`);
  }

  const sealed = await getFileServerSide(item.documentData);
  const original = await PDF.load(
    await getFileServerSide({
      data: item.documentData.initialData,
    }),
  );

  const { data: storageKey } = await putFileServerSide({
    name: item.title.toLowerCase().endsWith(".pdf") ? item.title : `${item.title}.pdf`,
    type: "application/pdf",
    arrayBuffer: async () => sealed,
  });

  return {
    itemId,
    storageKey,
    contentPageCount: original.getPageCount(),
  };
};
