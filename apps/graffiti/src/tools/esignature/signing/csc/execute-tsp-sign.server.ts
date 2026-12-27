import { base64ToBuffer, toBuffer } from "@graffiti/server/buffer.ts";
import { assertRecipientCanComplete } from "@graffiti/server/document/assert-recipient-can-complete.ts";
import {
  hashOidForDigest,
  policyToLibpdfSignerAlgo,
  CSC_DIGESTS,
} from "@graffiti/server/signing/csc/algorithm-resolver.ts";
import { decodeCscCertChain } from "@graffiti/server/signing/csc/cert-chain.ts";
import { decryptCscToken } from "@graffiti/server/signing/csc/ciphers.ts";
import { cscSignHash } from "@graffiti/server/signing/csc/client/signatures.ts";
import { buildTspAnchorName } from "@graffiti/server/signing/csc/pdf-names.ts";
import { CscCaptureSigner } from "@graffiti/server/signing/csc/signers/capture-signer.ts";
import { CscFifoSigner } from "@graffiti/server/signing/csc/signers/fifo-signer.ts";
import { getCscTransport } from "@graffiti/server/signing/csc/transport.ts";
import { resolveCscSignTimeTsa } from "@graffiti/server/signing/csc/tsa-resolver.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import {
  IdentityConfirmationMethod,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { assertRecipientFieldsComplete } from "@graffiti/shared/utils/signing-items.ts";
import { PDF } from "@libpdf/core";
import { and, eq, ne, notExists, sql } from "drizzle-orm";

import { db } from "../../../../../db/client";
import {
  documentAuditLogs,
  documentDatas,
  envelopes,
  fields,
  recipients,
} from "../../../../../db/schema/index";
import { recordEvent } from "../../../../server/events/record-event";
import { jobs } from "../../../../server/jobs/client";
import { putPdfFileServerSide } from "../../../../server/upload/put-file";
import { lockEnvelope } from "../../documents/lock-envelope.server";
import { getRecipientByToken } from "../get-recipient-by-token.server";
import { lockSigner } from "../signer-account.server";
import type { Signer } from "../signer-account.server";
import { loadCscCredential } from "./credential.server";
import { consumeCscSession, loadCscSession } from "./sign-session.server";
import type { CscSessionRow } from "./sign-session.server";

/**
 * CSC TSP sign-time orchestrator.
 *
 * Two-pass run, both passes operating on the same prep-time-persisted PDF
 * bytes (`CscSession.items[i].documentDataId` pins an immutable rendered
 * orphan row — see `prepare-recipient-signing.ts`):
 *
 * 1. Capture re-derives each item's `signedAttrs` digest under the
 *    session-pinned `signingTime` and asserts it matches the prep-time hash
 *    bit-for-bit. Defense in depth — the bytes are identical so a mismatch
 *    means libpdf changed between prep and sign or the row was tampered
 *    with. Throws `CSC_BASE_DOCUMENT_MUTATED` on divergence.
 * 2. A single batched `signatures/signHash` (§11.9) returns position-ordered
 *    signatures that the embed pass writes back into the same anchors via
 *    `CscFifoSigner`.
 *
 * Output bytes are in-place-copied onto `envelopeItem.documentData` (the
 * row id stays stable; only `type` + `data` change) — same pattern as
 * `materializeTspAnchorsForEnvelope`. The uploaded rows from
 * `putPdfFileServerSide` orbit as orphans.
 *
 * Persistence is bundled into one outer transaction so document-content
 * updates, recipient signing-status, audit log, and session consume commit
 * atomically. Post-tx side effects (emails) run after.
 */

export type ExecuteTspSignOptions = {
  sessionId: string;
  recipientToken: string;
  /** The signed-in person, if any. */
  viewerId?: number;
  requestMetadata?: RequestMetadata;
};

export type ExecuteTspSignResult = { outcome: "signed" } | { outcome: "already_signed" };

type CapturedItem = {
  envelopeItemId: string;
  recapturedDigestB64: string;
  anchorName: string;
  pdfBytes: Uint8Array;
};

type SignedItemDataUpdate = {
  /** Existing `envelopeItem.documentDataId` — receives the in-place data update. */
  envelopeItemDataId: string;
  /** Payload to copy onto the existing row. */
  uploadedData: string;
};

export const executeTspSign = async (
  opts: ExecuteTspSignOptions,
): Promise<ExecuteTspSignResult> => {
  const { sessionId, recipientToken, viewerId, requestMetadata } = opts;

  const session = await loadCscSession(sessionId);

  if (!session) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `CSC session "${sessionId}" not found.`,
    });
  }

  const recipient = await getRecipientByToken({ token: recipientToken }).catch(() => null);

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Recipient with token "${recipientToken}" not found.`,
    });
  }

  if (recipient.id !== session.recipientId) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "CSC session does not belong to the recipient identified by token.",
    });
  }

  // Idempotency: a 15s tRPC timeout that races with a successful sign can
  // leave the client retrying after the recipient row already flipped to
  // SIGNED. Return success rather than re-running.
  if (recipient.signingStatus === SigningStatus.SIGNED) {
    return { outcome: "already_signed" };
  }

  if (!session.encryptedSad || !session.sadExpiresAt) {
    throw new AppError(AppErrorCode.CSC_SAD_EXPIRED_PRE_SIGN, {
      message: "CSC session has no attached SAD — credential-scope OAuth must complete first.",
    });
  }

  if (session.sadExpiresAt.getTime() <= Date.now()) {
    throw new AppError(AppErrorCode.CSC_SAD_EXPIRED_PRE_SIGN, {
      message: "CSC SAD expired before sign-time execution.",
    });
  }

  const sad = decryptCscToken(session.encryptedSad);

  if (!sad) {
    throw new AppError(AppErrorCode.CSC_SAD_EXPIRED_PRE_SIGN, {
      message: "CSC SAD decrypt failed — key rotation or row corruption.",
    });
  }

  const credential = await loadCscCredential(recipient.id);

  if (!credential) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "CSC credential missing at sign time.",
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

  if (!credential.serviceTokenCiphertext || !credential.serviceTokenExpiresAt) {
    throw new AppError(AppErrorCode.CSC_REQUEST_FAILED, {
      message: "CSC credential has no persisted service token — recipient must re-auth.",
    });
  }

  if (credential.serviceTokenExpiresAt.getTime() <= Date.now()) {
    throw new AppError(AppErrorCode.CSC_REQUEST_FAILED, {
      message: "CSC service token expired — recipient must re-auth via service-scope OAuth.",
    });
  }

  const serviceToken = decryptCscToken(credential.serviceTokenCiphertext);

  if (!serviceToken) {
    throw new AppError(AppErrorCode.CSC_REQUEST_FAILED, {
      message: "CSC service token decrypt failed — operator re-auth required.",
    });
  }

  const chain = decodeCscCertChain(credential.certCache);

  const algo = policyToLibpdfSignerAlgo({
    keyType: parseOneOf(["RSA", "ECDSA"], credential.keyType),
    digestAlgorithm: parseOneOf(CSC_DIGESTS, credential.digestAlgorithm),
    signAlgoOid: credential.signatureAlgorithm,
    keyLenBits: credential.keyLenBits,
    hashAlgoOid: "",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, session.envelopeId),
    with: {
      envelopeItems: { with: { documentData: true } },
      recipients: true,
      documentMeta: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Envelope ${session.envelopeId} not found.`,
    });
  }

  assertRecipientCanComplete(envelope, recipient);

  assertSessionConfirmed(
    session,
    await db.transaction(
      async (tx) => await lockSigner(tx, { recipient, estateId: envelope.estateId, viewerId }),
    ),
    extractDocumentAuthMethods({
      documentAuth: envelope.authOptions,
      recipientAuth: recipient.authOptions,
    }).isCodeRequired,
  );

  // Fields can still be changed between prep and now. Checked again before the signature
  // is requested, since the seal job would otherwise refuse the envelope after it is signed.
  const recipientFields = await db.query.fields.findMany({
    where: and(eq(fields.envelopeId, envelope.id), eq(fields.recipientId, recipient.id)),
  });

  assertRecipientFieldsComplete({
    recipientId: recipient.id,
    fields: recipientFields,
  });

  // Capture pass: iterate session.items in order so the resulting hash array
  // is position-bound to session.items[*].ordinal.
  const capturedItems: Array<CapturedItem> = [];

  for (let i = 0; i < session.items.length; i++) {
    const sessionItem = session.items[i];

    const envelopeItem = envelope.envelopeItems.find(
      (item) => item.id === sessionItem.envelopeItemId,
    );

    if (!envelopeItem) {
      throw new AppError(AppErrorCode.CSC_BASE_DOCUMENT_MUTATED, {
        message: `Session references envelope item "${sessionItem.envelopeItemId}" not on envelope.`,
      });
    }

    const pinnedDocumentData = await db.query.documentDatas.findFirst({
      where: eq(documentDatas.id, sessionItem.documentDataId),
    });

    if (!pinnedDocumentData) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: `Document data "${sessionItem.documentDataId}" not found.`,
      });
    }

    const bytes = await getFileServerSide(pinnedDocumentData);
    const pdfDoc = await PDF.load(bytes);

    const captureSigner = new CscCaptureSigner({
      certificate: chain[0],
      certificateChain: chain.slice(1),
      algo,
    });

    const anchorName = buildTspAnchorName(recipient.id, envelopeItem.id);

    // Capture pass stays at B-B even though the embed pass below is B-T:
    // libpdf's B-T signature timestamp is added as a CMS *unsigned*
    // attribute *after* `signer.sign()` runs over the signed-attrs digest.
    // The signed-attrs builder (see CAdESDetachedBuilder.create in
    // @libpdf/core) takes only (signer, documentHash, digestAlgorithm,
    // signingTime) — no level-conditional attributes — so B-B and B-T
    // produce byte-identical signed-attrs for the same inputs. Capturing
    // at B-B avoids dragging the TSA into the dry-run.
    await pdfDoc.sign({
      signer: captureSigner,
      fieldName: anchorName,
      signingTime: session.signingTime,
      level: "B-B",
      digestAlgorithm: algo.digestAlgorithm,
    });

    if (captureSigner.capturedDigest === null) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "CscCaptureSigner was not invoked by pdf.sign during sign-time capture.",
      });
    }

    const recapturedDigestB64 = toBuffer(captureSigner.capturedDigest).toString("base64");

    if (recapturedDigestB64 !== sessionItem.hashB64) {
      throw new AppError(AppErrorCode.CSC_BASE_DOCUMENT_MUTATED, {
        message: `Re-derived signedAttrs digest at sign time diverged from prep-time hash for envelope item "${envelopeItem.id}".`,
      });
    }

    capturedItems.push({
      envelopeItemId: envelopeItem.id,
      recapturedDigestB64,
      anchorName,
      pdfBytes: bytes,
    });
  }

  // Defensive: session-item / captured-item position binding must hold.
  for (let i = 0; i < capturedItems.length; i++) {
    if (capturedItems[i].envelopeItemId !== session.items[i].envelopeItemId) {
      throw new AppError(AppErrorCode.CSC_EMBED_FAILED, {
        message: "Capture-pass item ordering diverged from session-pinned ordering.",
      });
    }
  }

  if (capturedItems.length === 0) {
    throw new AppError(AppErrorCode.CSC_EMBED_FAILED, {
      message: "CSC session contains no items — nothing to sign.",
    });
  }

  const hashes = capturedItems.map((c) => c.recapturedDigestB64);
  // The cscSignHash request schema requires a non-empty tuple; the explicit
  // check above narrows the array literal for the type system.
  const [firstHash, ...restHashes] = hashes;

  const transport = await getCscTransport();

  const signHashResp = await cscSignHash({
    baseUrl: transport.serviceBaseUrl,
    accessToken: serviceToken,
    credentialID: credential.credentialId,
    SAD: sad,
    hash: [firstHash, ...restHashes],
    signAlgo: credential.signatureAlgorithm,
    hashAlgo: hashOidForDigest(algo.digestAlgorithm),
  });

  if (signHashResp.signatures.length !== capturedItems.length) {
    throw new AppError(AppErrorCode.CSC_EMBED_FAILED, {
      message: `CSC signHash returned ${signHashResp.signatures.length} signatures for ${capturedItems.length} hashes.`,
    });
  }

  // Embed pass: per-item, reload the same prep-persisted PDF bytes and sign
  // with a single-signature FIFO signer. No re-render — bytes are exactly
  // the ones whose digest the TSP just authorised. Level is B-T: each
  // recipient's CMS gets a TSA-attested signature timestamp embedded as an
  // unsigned attribute, binding proven time to the signature itself (the
  // actual eIDAS AES/QES requirement). The TSA is resolved per-recipient
  // via the sign-time resolver — TSP if advertised (authorised with this
  // recipient's service-scope bearer), env otherwise.
  const timestampAuthority = resolveCscSignTimeTsa(transport, serviceToken);

  const signedItemDataUpdates: Array<SignedItemDataUpdate> = [];

  for (let i = 0; i < capturedItems.length; i++) {
    const captured = capturedItems[i];
    const sigBytes = base64ToBuffer(signHashResp.signatures[i]);

    const pdfDoc = await PDF.load(captured.pdfBytes);

    const fifoSigner = new CscFifoSigner({
      certificate: chain[0],
      certificateChain: chain.slice(1),
      algo,
      signatures: [sigBytes],
    });

    const signResult = await pdfDoc.sign({
      signer: fifoSigner,
      fieldName: captured.anchorName,
      signingTime: session.signingTime,
      level: "B-T",
      timestampAuthority,
      digestAlgorithm: algo.digestAlgorithm,
    });

    const envelopeItem = envelope.envelopeItems.find((item) => item.id === captured.envelopeItemId);

    if (!envelopeItem) {
      throw new AppError(AppErrorCode.CSC_EMBED_FAILED, {
        message: `Envelope item "${captured.envelopeItemId}" missing during embed pass.`,
      });
    }

    const fileName = envelope.title.endsWith(".pdf")
      ? envelope.title
      : `${envelope.title || "envelope"}.pdf`;

    const uploaded = await putPdfFileServerSide(
      {
        name: fileName,
        type: "application/pdf",
        arrayBuffer: async () => signResult.bytes,
      },
      envelopeItem.documentData.initialData ?? undefined,
    );

    // In-place data update target: the existing envelopeItem.documentDataId
    // row. `uploaded.documentData` is the freshly-created row whose payload
    // we'll copy on; that row stays orphan after the copy. Mirrors the
    // `materializeTspAnchorsForEnvelope` pattern.
    signedItemDataUpdates.push({
      envelopeItemDataId: envelopeItem.documentDataId,
      uploadedData: uploaded.documentData.data,
    });
  }

  // Single tx: per-item in-place data updates + recipient flip + audit log +
  // session consume. Atomic across items — if any write fails, the recipient
  // stays unsigned and the session row stays attached. `envelopeItem.
  // documentDataId` is preserved across the run; only `documentData.data`
  // changes. Mirrors `materializeTspAnchorsForEnvelope`.
  await db.transaction(async (tx) => {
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

    const signer = await lockSigner(tx, {
      recipient: lockedRecipient,
      estateId: envelope.estateId,
      viewerId,
    });

    // Read from the row being deleted: preparing again replaces how the person confirmed.
    const { confirmedWith } = assertSessionConfirmed(
      await consumeCscSession(sessionId, tx),
      signer,
      extractDocumentAuthMethods({
        documentAuth: lockedEnvelope.authOptions,
        recipientAuth: lockedRecipient.authOptions,
      }).isCodeRequired,
    );
    const userId = signer.type === "ACCOUNT" ? signer.userId : null;

    for (const { envelopeItemDataId, uploadedData } of signedItemDataUpdates) {
      await tx
        .update(documentDatas)
        .set({ data: uploadedData })
        .where(eq(documentDatas.id, envelopeItemDataId));
    }

    await tx
      .update(recipients)
      .set({
        signingStatus: SigningStatus.SIGNED,
        signedAt: new Date(),
        userId,
      })
      .where(eq(recipients.id, recipient.id));

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
        envelopeId: envelope.id,
        user: {
          id: userId,
          name: recipient.name,
          email: recipient.email,
        },
        requestMetadata,
        data: {
          recipientEmail: recipient.email,
          recipientName: recipient.name,
          recipientId: recipient.id,
          recipientRole: recipient.role,
          confirmedWith,
        },
      }),
    );

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_SIGNED,
        envelopeId: envelope.id,
        user: { id: userId, name: recipient.name, email: recipient.email },
        requestMetadata,
        data: {
          recipientEmail: recipient.email,
          recipientName: recipient.name,
          recipientId: recipient.id,
          recipientRole: recipient.role,
          providerId: credential.providerId,
          credentialId: credential.credentialId,
          sessionId,
          numItemsSigned: signedItemDataUpdates.length,
          signatureAlgorithm: credential.signatureAlgorithm,
          digestAlgorithm: credential.digestAlgorithm,
        },
      }),
    );

    await recordEvent(tx, {
      kind: "esignature.signed",
      estateId: envelope.estateId,
      actor: {
        userId,
        name: recipient.name,
        email: recipient.email,
      },
      thingId: envelope.id,
      data: {
        title: envelope.title,
      },
    });
  });

  // Post-tx side effects (emails, next-signer advancement, seal
  // job dispatch). Inlined rather than shared with the SES completion path —
  // the in-tx shape diverges enough (TSP swaps documentDataIds + consumes
  // the CSC session; SES doesn't) that a shared helper would obscure both.
  await jobs.triggerJob({
    name: "send.recipient.signed.email",
    payload: {
      envelopeId: envelope.id,
      recipientId: recipient.id,
    },
  });

  const pendingRecipients = await db
    .select({
      id: recipients.id,
      signingOrder: recipients.signingOrder,
      role: recipients.role,
    })
    .from(recipients)
    .where(
      and(
        eq(recipients.envelopeId, envelope.id),
        ne(recipients.signingStatus, SigningStatus.SIGNED),
        ne(recipients.role, RecipientRole.CC),
      ),
    )
    .orderBy(sql`${recipients.signingOrder} asc nulls last`, recipients.id);

  if (pendingRecipients.length > 0) {
    await jobs.triggerJob({
      name: "send.document.pending.email",
      payload: {
        envelopeId: envelope.id,
        recipientId: recipient.id,
      },
    });

    // TSP envelopes are forced SEQUENTIAL at send-time; this branch always
    // fires when pending recipients exist.
    const [nextRecipient] = pendingRecipients;

    await jobs.triggerJob({
      name: "send.signing.requested.email",
      payload: {
        userId: envelope.userId,
        envelopeId: envelope.id,
        recipientId: nextRecipient.id,
        requestMetadata,
      },
    });
  }

  const haveAllRecipientsSigned = await db.query.envelopes.findFirst({
    where: (envelopeRow) =>
      and(
        eq(envelopeRow.id, envelope.id),
        notExists(
          db
            .select({ id: recipients.id })
            .from(recipients)
            .where(
              and(
                eq(recipients.envelopeId, envelopeRow.id),
                ne(recipients.signingStatus, SigningStatus.SIGNED),
                ne(recipients.role, RecipientRole.CC),
              ),
            ),
        ),
      ),
  });

  if (haveAllRecipientsSigned) {
    await jobs.triggerJob({
      name: "internal.seal-document",
      payload: {
        envelopeId: envelope.id,
        requestMetadata,
      },
    });
  }

  return { outcome: "signed" };
};

/**
 * For requests with 2FA, account signers confirmed during preparation. A session prepared while they still counted as a
 * vendor has no confirmation, and they have to start again.
 */
export const assertSessionConfirmed = (
  { confirmedWith }: Pick<CscSessionRow, "confirmedWith">,
  signer: Signer,
  isCodeRequired: boolean,
) => {
  if (signer.type !== "ACCOUNT" || (!isCodeRequired && !confirmedWith)) {
    return { confirmedWith: undefined };
  }

  if (!confirmedWith || confirmedWith === IdentityConfirmationMethod.EMAIL_CODE) {
    throw new AppError("CONFIRMATION_REQUIRED", {
      message: "Confirm who you are to continue",
      statusCode: 403,
    });
  }

  return { confirmedWith };
};
