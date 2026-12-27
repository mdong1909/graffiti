import { toBuffer } from "@graffiti/server/buffer.ts";
import { assertRecipientCanComplete } from "@graffiti/server/document/assert-recipient-can-complete.ts";
import {
  CSC_DIGESTS,
  policyToLibpdfSignerAlgo,
} from "@graffiti/server/signing/csc/algorithm-resolver.ts";
import { decodeCscCertChain } from "@graffiti/server/signing/csc/cert-chain.ts";
import { buildTspAnchorName, buildTspStampName } from "@graffiti/server/signing/csc/pdf-names.ts";
import { CscCaptureSigner } from "@graffiti/server/signing/csc/signers/capture-signer.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import type { SignatureDisclosureVersion } from "@graffiti/shared/constants/signature-disclosure.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { TCscSessionItems } from "@graffiti/shared/types/csc-session.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { assertRecipientFieldsComplete } from "@graffiti/shared/utils/signing-items.ts";
import { PDF } from "@libpdf/core";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../../db/client";
import { documentAuditLogs, envelopes, recipients } from "../../../../../db/schema/index";
import type { FieldWithSignature } from "../../../../../db/types";
import { putPdfFileServerSide } from "../../../../server/upload/put-file";
import { lockEnvelope } from "../../documents/lock-envelope.server";
import { confirmSigner } from "../confirm-signer.server";
import { getIsRecipientsTurnToSign } from "../get-is-recipient-turn.server";
import type { SigningViewer } from "../signer-account.server";
import { loadCscCredential } from "./credential.server";
import { renderRecipientOverlay } from "./render-overlay.server";
import { upsertCscSession } from "./sign-session.server";

/**
 * CSC TSP prep-phase orchestrator.
 *
 * Per envelope item:
 *
 * 1. Render the recipient's overlay into the materialised PDF in memory.
 * 2. Persist the rendered bytes as a fresh `DocumentData` row — this is the
 *    immutable byte-source the sign pass will load. Pinning the rendered PDF
 *    (rather than re-rendering at sign time) eliminates the determinism risk
 *    of running Konva twice across the OAuth round-trip.
 * 3. Reload `pdfDoc` from the persisted bytes and dry-run `pdf.sign` with
 *    `CscCaptureSigner` to derive the `signedAttrs` digest — captured over
 *    the same bytes the sign pass will load.
 *
 * The resulting `{ envelopeItemId, documentDataId, hashB64, ordinal }` tuples
 * are stored on `CscSession.itemsJson`. `documentDataId` pins the orphan
 * rendered row, not `envelopeItem.documentDataId` — the latter stays stable
 * (in-place data updates only, mirroring the materialise pattern).
 *
 * Sequential per item — PDF parse + libpdf sign is CPU-heavy and per-recipient
 * concurrency is wasted on a single Node event loop.
 */

export type PrepareCscRecipientSigningOptions = {
  /** Recipient token from `/sign/{token}` URL. */
  recipientToken: string;
  /** The signed-in person, if any. */
  viewer?: SigningViewer;
  /** The confirmation a signer with an account made for this document. */
  confirmationId?: string;
  /** The signature disclosure they were shown when they pressed Sign. */
  agreedDisclosure: SignatureDisclosureVersion;
  /** Forwarded for audit log attribution. */
  requestMetadata?: RequestMetadata;
};

export type PrepareCscRecipientSigningResult = {
  status: "REDIRECT";
  redirectUrl: string;
  /** The `CscSession` the redirect authorises. */
  sessionId: string;
};

export const prepareCscRecipientSigning = async (
  opts: PrepareCscRecipientSigningOptions,
): Promise<PrepareCscRecipientSigningResult> => {
  const { recipientToken, viewer, confirmationId, agreedDisclosure, requestMetadata } = opts;

  const recipient = await db.query.recipients
    .findFirst({
      where: eq(recipients.token, recipientToken),
      // `signature` must be eager-loaded — `renderRecipientOverlay` runs the
      // field renderer in `export` mode, which throws `MISSING_SIGNATURE` for
      // any inserted SIGNATURE field without signature data. Mirrors the
      // include pattern in `seal-document.handler.ts`.
      with: { fields: { with: { signature: true } } },
    })
    .catch(() => null);

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Recipient with token "${recipientToken}" not found.`,
    });
  }

  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, recipient.envelopeId),
    with: {
      envelopeItems: {
        with: {
          documentData: true,
        },
      },
      recipients: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Envelope ${recipient.envelopeId} not found.`,
    });
  }

  if (!isTspEnvelope(envelope)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "prepareCscRecipientSigning called for a non-TSP envelope.",
    });
  }

  assertRecipientCanComplete(envelope, recipient);

  if (!(await getIsRecipientsTurnToSign({ token: recipientToken }))) {
    throw new AppError(AppErrorCode.RECIPIENT_OUT_OF_TURN, {
      message: `Recipient ${recipient.id} attempted to sign before it was their turn`,
      statusCode: 400,
    });
  }

  // TSP envelopes never reach `completeDocumentWithToken`, so this is the only place the
  // recipient's fields are checked before they are rendered and signed. The seal job runs
  // the same check after every recipient has signed, when nothing can be corrected.
  assertRecipientFieldsComplete({
    recipientId: recipient.id,
    fields: recipient.fields,
  });

  const credential = await loadCscCredential(recipient.id);

  if (!credential) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "CSC credential missing — service-scope OAuth must complete first.",
    });
  }

  if (!credential.certCache) {
    throw new AppError(AppErrorCode.CSC_CERT_INVALID, {
      message: "CSC credential has no persisted certificate chain.",
    });
  }

  if (credential.keyLenBits === null) {
    throw new AppError(AppErrorCode.CSC_ALGORITHM_REFUSED, {
      message: "CSC credential omits persisted keyLenBits — service-scope OAuth must re-run.",
    });
  }

  const chain = decodeCscCertChain(credential.certCache);

  const algo = policyToLibpdfSignerAlgo({
    keyType: parseOneOf(["RSA", "ECDSA"], credential.keyType),
    digestAlgorithm: parseOneOf(CSC_DIGESTS, credential.digestAlgorithm),
    signAlgoOid: credential.signatureAlgorithm,
    keyLenBits: credential.keyLenBits,
    // `policyToLibpdfSignerAlgo` does not read `hashAlgoOid`; passing empty
    // string keeps the synthetic policy type-correct without re-derivation.
    hashAlgoOid: "",
  });

  // Pin a single signingTime for every per-item capture so the embed pass
  // re-derives byte-identical signedAttrs digests.
  const signingTime = new Date();

  const items: TCscSessionItems = [];

  for (const envelopeItem of envelope.envelopeItems) {
    const recipientFieldsOnItem = recipient.fields.filter(
      (field) => field.envelopeItemId === envelopeItem.id,
    );

    const pagesWithFields = new Set<number>();

    for (const field of recipientFieldsOnItem) {
      pagesWithFields.add(field.page);
    }

    const bytes = await getFileServerSide(envelopeItem.documentData);
    const pdfDoc = await PDF.load(bytes);

    for (const pageNumber of pagesWithFields) {
      const fieldsOnPage: Array<FieldWithSignature> = recipientFieldsOnItem.filter(
        (field) => field.page === pageNumber,
      );

      await renderRecipientOverlay({
        pdfDoc,
        stampName: buildTspStampName(recipient.id, envelopeItem.id, pageNumber),
        pageNumber,
        fields: fieldsOnPage,
      });
    }

    // Persist the rendered PDF as an orphan `DocumentData` row before the
    // capture pass so sign-time can load byte-identical input — eliminates
    // the determinism risk of running Konva again after the OAuth round-trip.
    const renderedBytes = await pdfDoc.save({ incremental: true });

    const fileName = envelope.title.endsWith(".pdf")
      ? envelope.title
      : `${envelope.title || "envelope"}.pdf`;

    const renderedUpload = await putPdfFileServerSide(
      {
        name: fileName,
        type: "application/pdf",
        arrayBuffer: async () => renderedBytes,
      },
      envelopeItem.documentData.initialData ?? undefined,
    );

    // Reload from the persisted bytes so the capture pass operates on the
    // exact same bytes the sign pass will fetch from storage. Skipping the
    // reload would compute the digest over an in-memory incremental update
    // that diverges from what `PDF.load(renderedBytes)` produces.
    const capturePdfDoc = await PDF.load(renderedBytes);

    const captureSigner = new CscCaptureSigner({
      certificate: chain[0],
      certificateChain: chain.slice(1),
      algo,
    });

    const anchorName = buildTspAnchorName(recipient.id, envelopeItem.id);

    // Capture at B-B even though the eventual embed pass is B-T. The B-T
    // signature timestamp is a CMS *unsigned* attribute, added by libpdf
    // after `signer.sign()` runs over the signed-attrs digest — so B-B and
    // B-T produce byte-identical signed-attrs for the same `(signer,
    // documentHash, digestAlgorithm, signingTime)` tuple. See the matching
    // note in `execute-tsp-sign.ts`.
    await capturePdfDoc.sign({
      signer: captureSigner,
      fieldName: anchorName,
      signingTime,
      level: "B-B",
      digestAlgorithm: algo.digestAlgorithm,
    });

    if (captureSigner.capturedDigest === null) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "CscCaptureSigner was not invoked by pdf.sign during prep.",
      });
    }

    items.push({
      envelopeItemId: envelopeItem.id,
      documentDataId: renderedUpload.documentData.id,
      hashB64: toBuffer(captureSigner.capturedDigest).toString("base64"),
      ordinal: items.length,
    });
  }

  // The confirmation is used up here, because the hashes the provider is about to sign are fixed now. The session
  // carries how the person confirmed to `executeTspSign`, which checks the person again.
  const session = await db.transaction(async (tx) => {
    const lockedEnvelope = await lockEnvelope(tx, envelope.id);

    const lockedRecipient = await tx.query.recipients.findFirst({
      where: and(eq(recipients.id, recipient.id), eq(recipients.token, recipientToken)),
    });

    if (!lockedRecipient) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: `Recipient ${recipient.id} not found.`,
      });
    }

    assertRecipientCanComplete(lockedEnvelope, lockedRecipient);

    const { confirmedWith } = await confirmSigner(tx, {
      recipient: lockedRecipient,
      estateId: envelope.estateId,
      isCodeRequired: extractDocumentAuthMethods({
        documentAuth: lockedEnvelope.authOptions,
        recipientAuth: lockedRecipient.authOptions,
      }).isCodeRequired,
      viewer,
      confirmationId,
    });

    return await upsertCscSession(tx, {
      recipientId: recipient.id,
      envelopeId: envelope.id,
      signingTime,
      items,
      confirmedWith: confirmedWith ?? null,
    });
  });

  await db.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_SIGN_REQUESTED,
      envelopeId: envelope.id,
      user: { name: recipient.name, email: recipient.email },
      requestMetadata,
      data: {
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        recipientId: recipient.id,
        recipientRole: recipient.role,
        providerId: credential.providerId,
        credentialId: credential.credentialId,
        sessionId: session.id,
        numSignatures: items.length,
        agreedDisclosure,
      },
    }),
  );

  const redirectUrl = `${getAppUrl()}/api/csc/oauth/authorize?scope=credential&session=${session.id}`;

  return {
    status: "REDIRECT",
    redirectUrl,
    sessionId: session.id,
  };
};
