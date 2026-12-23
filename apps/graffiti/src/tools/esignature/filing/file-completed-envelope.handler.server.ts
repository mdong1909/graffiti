import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { DocumentStatus, EnvelopeType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { PDF } from "@libpdf/core";
import { and, asc, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";
import { putFileServerSide } from "../../../server/upload/put-file";
import {
  fileDocument,
  findUnfiledSourceIds,
  findUnfiledStorageKeys,
} from "../../files/file-document.server";
import type { TFileCompletedEnvelopeJobDefinition } from "./file-completed-envelope.server";

/** Copies a completed contract's sealed PDFs and files them, as one document. */
export const run = async ({
  payload: { envelopeId },
  io,
}: {
  payload: TFileCompletedEnvelopeJobDefinition;
  io: JobRunIO;
}) => {
  const itemIds = await io.runTask("find-files", async () => {
    const envelope = await loadCompletedEnvelope(envelopeId);
    const [unfiledId] = await findUnfiledSourceIds("esignature", [envelopeId]);

    return envelope && unfiledId ? envelope.envelopeItems.map(({ id }) => id) : [];
  });

  if (itemIds.length === 0) {
    return;
  }

  const files: Array<{ storageKey: string; title: string; contentPageCount: number }> = [];

  for (const itemId of itemIds) {
    files.push(await io.runTask(`copy-${itemId}`, async () => await copySealedPdf(itemId)));
  }

  await io.runTask("file", async () => {
    const envelope = await loadCompletedEnvelope(envelopeId);

    // Without one, it was erased since the copies were made.
    if (envelope) {
      await fileDocument({
        teamId: envelope.teamId,
        source: {
          tool: "esignature",
          id: envelope.id,
        },
        name: envelope.title,
        signedAt: envelope.completedAt ?? envelope.updatedAt,
        vendorName: getVendorName(envelope.recipients),
        files,
      });
    }

    // This step can run again after it has filed them, so only what no entry uses may go.
    await deleteCopies(await findUnfiledStorageKeys(files.map(({ storageKey }) => storageKey)));
  });
};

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
    storageKey,
    title: item.title,
    contentPageCount: original.getPageCount(),
  };
};

const deleteCopies = async (storageKeys: ReadonlyArray<string>) => {
  for (const storageKey of storageKeys) {
    await getStorageProvider()
      .deleteFile(storageKey)
      .catch((error: unknown) => {
        logger.warn({ err: error, storageKey }, "Failed to delete an unused copy of a sealed PDF");
      });
  }
};
