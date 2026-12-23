import { resolveCscSealTimeTsa } from "@graffiti/server/signing/csc/tsa-resolver.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type {
  DocumentMeta,
  Envelope,
  EnvelopeItem,
  Recipient,
  User,
} from "@graffiti/shared/records/rows.ts";
import type { CreateDocumentAuditLogDataResponse } from "@graffiti/shared/utils/document-audit-logs.ts";
import { HttpTimestampAuthority, PDF } from "@libpdf/core";
import type { TimestampAuthority } from "@libpdf/core";
import { eq } from "drizzle-orm";

import { db } from "../../../../../db/client";
import { documentAuditLogs, documentDatas, envelopes } from "../../../../../db/schema/index";
import type { DocumentData } from "../../../../../db/types";
import { putPdfFileServerSide } from "../../../../server/upload/put-file";
import { addSignedFiles } from "../../pdf/add-signed-files.server";
import type { SealedFile } from "../../pdf/add-signed-files.server";

/**
 * TSP envelope finalisation step run from the `seal-document` job.
 *
 * Replaces the SES "decorate + p12 sign" pass: recipient bytes are already
 * PAdES-signed by each recipient's CSC TSP, so the seal step is reduced to
 * a per-item PAdES B-LTA upgrade — libpdf's `pdf.addArchivalData()` runs
 * the full archive sequence (DSS for every existing signature + archival
 * `/DocTimeStamp` + DSS for the timestamp's own chain), and the resulting
 * bytes are copied in-place onto each `envelopeItem.documentData` row.
 * `envelopeItem.documentDataId` stays stable across the whole envelope
 * lifecycle (materialise → per-recipient signs → finalise) — mirrors the
 * pattern used by `materializeTspAnchorsForEnvelope` and `executeTspSign`.
 *
 * Certificate / audit-log sidecar PDFs are intentionally NOT merged into
 * the signed bytes here — they're rendered on-demand at download time so
 * the signed PDF stays byte-identical to what each recipient's SAD
 * authorised. Rejection and resealing are unsupported in V1 and rejected
 * by the caller before this runs.
 */

export type FinalizeTspEnvelopeCompletionOptions = {
  envelope: Envelope & {
    documentMeta: DocumentMeta | null;
    recipients: Array<Recipient>;
    envelopeItems: Array<EnvelopeItem & { documentData: DocumentData }>;
    user: Pick<User, "name" | "email">;
  };
  envelopeCompletedAuditLog: CreateDocumentAuditLogDataResponse;
  requestMetadata?: RequestMetadata;
};

type ArchivedItem = SealedFile & {
  /** Existing `envelopeItem.documentDataId` — target of the in-place update. */
  envelopeItemDataId: string;
};

export const finalizeTspEnvelopeCompletion = async (
  opts: FinalizeTspEnvelopeCompletionOptions,
): Promise<void> => {
  const { envelope, envelopeCompletedAuditLog } = opts;

  // Resolve the TSA up-front — fail fast if the instance is mis-configured
  // before we start round-tripping PDF bytes through storage.
  const tsa = resolveCscSealTimeTsa();
  const timestampAuthority = buildLibpdfTsa(tsa);

  const archivedItems: Array<ArchivedItem> = [];

  for (const envelopeItem of envelope.envelopeItems) {
    const pdfBytes = await getFileServerSide(envelopeItem.documentData);
    const pdfDoc = await PDF.load(pdfBytes);

    // PAdES B-LTA in one call. Internally:
    //   1. Gather LTV (certs/OCSP/CRL) for every existing signed field and
    //      write a single DSS incremental update.
    //   2. Add an archival `/DocTimeStamp` over the result.
    //   3. Gather LTV for the new timestamp's own certificate chain.
    // All three are append-only incremental updates — every prior recipient
    // signature's `/ByteRange` stays valid.
    const archived = await pdfDoc.addArchivalData({ timestampAuthority });

    const { documentData: uploaded } = await putPdfFileServerSide(
      {
        name: envelopeItem.title.endsWith(".pdf")
          ? envelopeItem.title
          : `${envelopeItem.title}.pdf`,
        type: "application/pdf",
        arrayBuffer: async () => archived.bytes,
      },
      envelopeItem.documentData.initialData,
    );

    archivedItems.push({
      envelopeItemDataId: envelopeItem.documentData.id,
      fileId: envelopeItem.fileId,
      storageKey: uploaded.data,
      contentPageCount: pdfDoc.getPageCount(),
    });
  }

  // Single tx: per-item in-place data updates + envelope status flip +
  // completion audit log. `envelopeItem.documentDataId` is preserved; the
  // freshly-uploaded `DocumentData` rows orbit as orphans.
  const completedAt = new Date();

  await db.transaction(async (tx) => {
    for (const { envelopeItemDataId, storageKey } of archivedItems) {
      await tx
        .update(documentDatas)
        .set({ data: storageKey })
        .where(eq(documentDatas.id, envelopeItemDataId));
    }

    await tx
      .update(envelopes)
      .set({
        status: DocumentStatus.COMPLETED,
        completedAt,
      })
      .where(eq(envelopes.id, envelope.id));

    await tx.insert(documentAuditLogs).values(envelopeCompletedAuditLog);

    await addSignedFiles(tx, {
      recipients: envelope.recipients,
      sealedFiles: archivedItems,
      signedAt: completedAt,
    });
  });
};

/**
 * Wrap a resolved seal-time TSA config into a libpdf `TimestampAuthority`.
 *
 * Env only at seal time — the archival `/DocTimeStamp` is the operator's
 * long-term trust anchor and SHOULD point at a dedicated qualified archival
 * TSA (e.g. DigiCert) that's independent of the per-recipient TSP. We
 * deliberately don't fall back to the TSP here: doing so would couple the
 * archive's longevity to a TSP that may revoke or rotate without notice,
 * and would require keeping a live service-scope bearer around at the
 * seal-document job which has no recipient context anyway.
 *
 * First URL only — multi-URL fallback can layer on later via a composite
 * wrapper if operators need it.
 */
const buildLibpdfTsa = (tsa: { urls: Array<string> }): TimestampAuthority => {
  return new HttpTimestampAuthority(tsa.urls[0]);
};
