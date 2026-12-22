import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import type { ContentImageMap } from "@graffiti/shared/content-renderer/content-renderer.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeContentSnapshot } from "@graffiti/shared/utils/envelope-content.ts";
import { areEnvelopeContentsEqual } from "@graffiti/shared/utils/envelope-content.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import type { Tx } from "../../../../db/client";
import { envelopeContents, envelopeItems } from "../../../../db/schema/index";
import type { DocumentData } from "../../../../db/types";
import { putPdfFileServerSide } from "../../../server/upload/put-file";
import { lockEnvelope } from "../documents/lock-envelope.server";
import { generatePartialSignedPdf } from "../pdf/generate-partial-signed-pdf.server";
import type { OverlayContent } from "../pdf/insert-field-in-pdf-v2.server";

/**
 * Each render holds the item's PDF several times over (bytes, parsed document,
 * saved output, upload copy), so memory scales with how many items render at
 * once. Two keeps the S3 round trips overlapped without that.
 */
export const RENDER_CONTENTS_CONCURRENCY = 2;

type RenderContentsOntoPdfOptions = {
  pdfData: Uint8Array;
  contents: Array<OverlayContent>;
  images?: ContentImageMap;
};

/**
 * Throws `MISSING_CONTENT_IMAGE` if an image content's image cannot be loaded,
 * since exporting it would silently drop it from the document.
 */
const renderContentsOntoPdf = async ({
  pdfData,
  contents,
  images,
}: RenderContentsOntoPdfOptions) => {
  if (contents.length === 0) {
    return pdfData;
  }

  return await generatePartialSignedPdf({ pdfData, fields: [], contents, images });
};

export type RenderedEnvelopeItem = {
  envelopeItemId: string;
  previousDocumentDataId: string;
  documentData: DocumentData;
};

type RenderContentsIntoEnvelopeItemOptions = {
  envelopeItemId: string;
  contents: Array<OverlayContent>;
  images?: ContentImageMap;
};

/**
 * The item is deliberately NOT pointed at the new copy here. Sending renders
 * every item first and then switches them all together with
 * `commitRenderedEnvelopeItems`, inside the transaction that moves the
 * envelope on from DRAFT, so a failure anywhere in between leaves every item
 * on its original file rather than some on a rendered one which a later send
 * would render onto a second time.
 *
 * `initialData` is carried over untouched so the original upload remains
 * downloadable and a reseal, which starts over from `initialData` and
 * reinserts the contents itself, produces a single copy of each content.
 */
export const renderContentsIntoEnvelopeItem = async ({
  envelopeItemId,
  contents,
  images,
}: RenderContentsIntoEnvelopeItemOptions): Promise<RenderedEnvelopeItem | null> => {
  if (contents.length === 0) {
    return null;
  }

  const envelopeItem = await db.query.envelopeItems.findFirst({
    where: eq(envelopeItems.id, envelopeItemId),
    with: {
      documentData: true,
    },
  });

  if (!envelopeItem) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Envelope item ${envelopeItemId} not found`,
    });
  }

  const currentPdf = await getFileServerSide(envelopeItem.documentData);

  const renderedPdf = await renderContentsOntoPdf({
    pdfData: currentPdf,
    contents,
    images,
  });

  const { documentData: renderedDocumentData } = await putPdfFileServerSide(
    {
      name: envelopeItem.title,
      type: "application/pdf",
      arrayBuffer: async () => renderedPdf,
    },
    envelopeItem.documentData.initialData,
  );

  return {
    envelopeItemId: envelopeItem.id,
    previousDocumentDataId: envelopeItem.documentData.id,
    documentData: renderedDocumentData,
  };
};

type CommitRenderedEnvelopeItemsOptions = {
  envelopeId: string;
  contents: Array<EnvelopeContentSnapshot>;
  renderedEnvelopeItems: Array<RenderedEnvelopeItem>;
};

/**
 * Must run inside the transaction which moves the envelope on from DRAFT so
 * either every item switches or none does.
 *
 * Rendering happens outside that transaction, since it is slow, so a content
 * write can land in between. The write's own status check
 * (`assertContentCanBeChanged`) only catches the case where the send has
 * already committed; the check here catches the other order. Both sides take
 * the same lock on the envelope row (`lockEnvelope`), so whichever gets it second
 * sees the other's committed state and fails.
 *
 * Each switch is guarded by the document data the item pointed at when it was
 * rendered, so a concurrent send which already switched it aborts the
 * transaction rather than pointing the item at a render of a stale file.
 */
export const commitRenderedEnvelopeItems = async (
  tx: Tx,
  { envelopeId, contents, renderedEnvelopeItems }: CommitRenderedEnvelopeItemsOptions,
) => {
  await assertEnvelopeContentsUnchanged(tx, { envelopeId, contents });

  for (const { envelopeItemId, previousDocumentDataId, documentData } of renderedEnvelopeItems) {
    const updatedItems = await tx
      .update(envelopeItems)
      .set({
        documentDataId: documentData.id,
      })
      .where(
        and(
          eq(envelopeItems.id, envelopeItemId),
          eq(envelopeItems.documentDataId, previousDocumentDataId),
        ),
      )
      .returning({ id: envelopeItems.id });

    if (updatedItems.length !== 1) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Envelope item ${envelopeItemId} was modified while its contents were being inserted`,
      });
    }
  }
};

type AssertEnvelopeContentsUnchangedOptions = {
  envelopeId: string;
  contents: Array<EnvelopeContentSnapshot>;
};

const assertEnvelopeContentsUnchanged = async (
  tx: Tx,
  { envelopeId, contents }: AssertEnvelopeContentsUnchangedOptions,
) => {
  await lockEnvelope(tx, envelopeId);

  const currentContents = await tx.query.envelopeContents.findMany({
    where: eq(envelopeContents.envelopeId, envelopeId),
    columns: {
      id: true,
      envelopeItemId: true,
      contentMeta: true,
      dataContentId: true,
    },
  });

  if (!areEnvelopeContentsEqual(contents, currentContents)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "The envelope contents were modified while the document was being sent",
    });
  }
};
