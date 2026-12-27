import { toBuffer } from "@graffiti/server/buffer.ts";
import { insertFormValuesInPdf } from "@graffiti/server/pdf/insert-form-values-in-pdf.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { resolveExpiresAt } from "@graffiti/shared/constants/envelope-expiration.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import {
  DocumentSigningOrder,
  DocumentStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type {
  DocumentMeta,
  Envelope,
  EnvelopeItem,
  Field,
  Recipient,
} from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { ZDocumentFormValuesSchema } from "@graffiti/shared/types/document-form-values.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { isSentByEmail } from "@graffiti/shared/utils/document.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { getRecipientsInActiveSigningStep } from "@graffiti/shared/utils/recipient-groups.ts";
import {
  getRecipientsWithMissingFields,
  isRecipientEmailValidForSending,
} from "@graffiti/shared/utils/recipients.ts";
import { and, eq, ne, notInArray, sql } from "drizzle-orm";
import { isDeepEqual } from "remeda";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  documentMetas,
  envelopeItems,
  envelopes,
  fields as fieldsTable,
  recipients,
  users,
} from "../../../../db/schema/index";
import type { DocumentData } from "../../../../db/types";
import { recordEvent } from "../../../server/events/record-event";
import { jobs } from "../../../server/jobs/client";
import { putNormalizedPdfFileServerSide } from "../../../server/upload/put-file";
import { assertUserNotDisabled } from "../../../server/user/assert-user-not-disabled";
import { materializeTspAnchorsForEnvelope } from "../signing/csc/materialize-anchors.server";
import { linkRecipientsToAccounts } from "../signing/link-recipients.server";
import { extractRecipientAutoInsertValues } from "./auto-insert-values.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { assertEnvelopeIsDraft, lockDraftEnvelope } from "./lock-draft-envelope.server";
import { discardWorkingCopies } from "./working-copies.server";

export type SendDocumentOptions = {
  id: EnvelopeIdOptions;
  userId: number;
  estateId: number;
  sendEmail?: boolean;
  requestMetadata: ApiRequestMetadata;
};

export const sendDocument = async ({
  id,
  userId,
  estateId,
  sendEmail,
  requestMetadata,
}: SendDocumentOptions) => {
  const sender = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      banned: true,
    },
  });

  if (!sender) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
      statusCode: 404,
    });
  }

  // Refuse to send on behalf of a disabled account. Guards distribute
  // and redistribute.
  assertUserNotDisabled(sender);

  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    userId,
    estateId,
    permission: "esignature.send",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      recipients: {
        orderBy: (recipient, { asc }) => [
          sql`${recipient.signingOrder} asc nulls last`,
          asc(recipient.id),
        ],
      },
      fields: true,
      documentMeta: true,
      envelopeItems: {
        columns: {
          id: true,
        },
        with: {
          documentData: {
            columns: {
              type: true,
              id: true,
              data: true,
              initialData: true,
            },
          },
        },
      },
    },
  });

  if (!envelope) {
    throw new Error("Document not found");
  }

  assertEnvelopeIsDraft(envelope);

  if (envelope.recipients.length === 0) {
    throw new Error("Document has no recipients");
  }

  const signingOrder = envelope.documentMeta?.signingOrder || DocumentSigningOrder.PARALLEL;

  if (
    isTspEnvelope(envelope) &&
    signingOrder === DocumentSigningOrder.PARALLEL &&
    envelope.documentMeta
  ) {
    logger.warn(
      `[CSC] Coercing signingOrder=PARALLEL → SEQUENTIAL for ${envelope.signatureLevel} envelope ${envelope.id} at send time. The schema-layer guard should have caught this earlier.`,
    );

    await db.transaction(async (tx) => {
      await lockDraftEnvelope(tx, envelope.id);

      await tx
        .update(documentMetas)
        .set({
          signingOrder: DocumentSigningOrder.SEQUENTIAL,
        })
        .where(eq(documentMetas.id, envelope.documentMetaId));
    });

    envelope.documentMeta.signingOrder = DocumentSigningOrder.SEQUENTIAL;
  }

  if (envelope.envelopeItems.length === 0) {
    throw new Error("Missing envelope items");
  }

  if (envelope.formValues) {
    await Promise.all(
      envelope.envelopeItems.map(async (envelopeItem) => {
        await injectFormValuesIntoDocument(envelope, envelopeItem);
      }),
    );
  }

  // The email decides whether someone signs with their account or by link, so everyone asked to act needs one.
  envelope.recipients.forEach((recipient) => {
    if (recipient.role !== RecipientRole.CC && !isRecipientEmailValidForSending(recipient)) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Recipient ${recipient.id} requires an email.`,
      });
    }
  });

  assertRecipientsHaveRequiredFields(envelope);

  const recipientsToNotify = getSigningRequestRecipients({ envelope, sendEmail });

  const allRecipientsHaveNoActionToTake = envelope.recipients.every(
    (recipient) =>
      recipient.role === RecipientRole.CC || recipient.signingStatus === SigningStatus.SIGNED,
  );

  if (allRecipientsHaveNoActionToTake) {
    // Nobody is left to act, so the send transaction below is skipped.
    await db.transaction(async (tx) => {
      await lockDraftEnvelope(tx, envelope.id);

      const lockedRecipients = await tx.query.recipients.findMany({
        where: eq(recipients.envelopeId, envelope.id),
      });

      assertRecipientsUnchangedSinceRead(envelope, lockedRecipients);

      await tx
        .update(envelopes)
        .set({
          status: DocumentStatus.PENDING,
        })
        .where(eq(envelopes.id, envelope.id));
    });

    await jobs.triggerJob({
      name: "internal.seal-document",
      payload: {
        envelopeId: envelope.id,
        requestMetadata: requestMetadata?.requestMetadata,
      },
    });

    // Keep the return type the same for the `sendDocument` method
    const sealedEnvelope = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
      with: {
        documentMeta: true,
        recipients: true,
      },
    });

    if (!sealedEnvelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document not found",
      });
    }

    return sealedEnvelope;
  }

  // Fails fast before the slow work below. The values come from the re-run under the lock.
  resolveFieldsToAutoInsert(envelope);

  if (isTspEnvelope(envelope)) {
    await materializeTspAnchorsForEnvelope({
      envelopeId: envelope.id,
    });
  }

  const updatedEnvelope = await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelope.id);

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {},
      }),
    );

    const lockedEnvelope = await tx.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
      columns: {
        id: true,
      },
      with: {
        recipients: true,
        fields: true,
      },
    });

    if (!lockedEnvelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document not found",
      });
    }

    assertRecipientsUnchangedSinceRead(envelope, lockedEnvelope.recipients);

    assertRecipientsHaveRequiredFields(lockedEnvelope);

    const fieldsToAutoInsert = resolveFieldsToAutoInsert(lockedEnvelope);

    const autoInsertedFields = await Promise.all(
      fieldsToAutoInsert.map(async (field) => {
        // Warning: Only auto-insert fields if the recipient has not been sent the document yet.
        const [updatedField] = await tx
          .update(fieldsTable)
          .set({
            customText: field.customText,
            inserted: true,
          })
          .where(eq(fieldsTable.id, field.fieldId))
          .returning();

        return updatedField;
      }),
    );

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELDS_AUTO_INSERTED,
        envelopeId: envelope.id,
        data: {
          fields: autoInsertedFields.map((field) => ({
            fieldId: field.id,
            fieldType: field.type,
            recipientId: field.recipientId,
          })),
        },
        // Don't put metadata or user here since it's a system event.
      }),
    );

    // Set expiresAt on each recipient that hasn't already signed/rejected.
    // Exclude CC recipients since they don't sign and shouldn't be subject to expiry.
    await tx
      .update(recipients)
      .set({
        expiresAt: resolveExpiresAt(),
        expirationNotifiedAt: null,
      })
      .where(
        and(
          eq(recipients.envelopeId, envelope.id),
          notInArray(recipients.signingStatus, [SigningStatus.SIGNED, SigningStatus.REJECTED]),
          ne(recipients.role, RecipientRole.CC),
        ),
      );

    await linkRecipientsToAccounts(tx, eq(recipients.envelopeId, envelope.id));

    await tx
      .update(envelopes)
      .set({
        status: DocumentStatus.PENDING,
      })
      .where(eq(envelopes.id, envelope.id));

    const sentEnvelope = await tx.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
      with: {
        documentMeta: true,
        recipients: true,
      },
    });

    if (!sentEnvelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document not found",
      });
    }

    await recordEvent(tx, {
      kind: "esignature.sent",
      estateId: sentEnvelope.estateId,
      actor: {
        userId,
      },
      thingId: sentEnvelope.id,
      data: {
        title: sentEnvelope.title,
        signerCount: sentEnvelope.recipients.filter(({ role }) => role === RecipientRole.SIGNER)
          .length,
      },
    });

    return sentEnvelope;
  });

  await Promise.all(
    recipientsToNotify.map(async (recipient) => {
      await jobs.triggerJob({
        name: "send.signing.requested.email",
        payload: {
          userId,
          envelopeId: envelope.id,
          recipientId: recipient.id,
          requestMetadata: requestMetadata?.requestMetadata,
        },
      });
    }),
  );

  return updatedEnvelope;
};

const toSendDecisionInput = (recipient: Recipient) => ({
  id: recipient.id,
  email: recipient.email,
  role: recipient.role,
  signingOrder: recipient.signingOrder,
  signingStatus: recipient.signingStatus,
  authOptions: recipient.authOptions,
});

const sortById = (recipients: Array<Recipient>) =>
  [...recipients].sort((a, b) => a.id - b.id).map((recipient) => toSendDecisionInput(recipient));

/**
 * Who is emailed and the auth checks are decided from the read made before the lock.
 */
const assertRecipientsUnchangedSinceRead = (
  envelope: Pick<Envelope, "id"> & { recipients: Array<Recipient> },
  lockedRecipients: Array<Recipient>,
) => {
  if (!isDeepEqual(sortById(envelope.recipients), sortById(lockedRecipients))) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Document ${envelope.id} was changed by another request while it was being sent, try again`,
      statusCode: 409,
    });
  }
};

type SendFieldsSnapshot = {
  recipients: Array<Recipient>;
  fields: Array<Field>;
};

const assertRecipientsHaveRequiredFields = ({ recipients, fields }: SendFieldsSnapshot) => {
  const recipientsWithMissingFields = getRecipientsWithMissingFields(recipients, fields);

  if (recipientsWithMissingFields.length > 0) {
    const missingRecipientDescriptions = recipientsWithMissingFields
      .map((r) => (r.name ? `${r.name} (${r.email}, id: ${r.id})` : `${r.email} (id: ${r.id})`))
      .join(", ");

    throw new AppError(AppErrorCode.MISSING_SIGNATURE_FIELD, {
      message: `The following recipients are missing required fields: ${missingRecipientDescriptions}. Signers must have at least one signature field.`,
    });
  }
};

const resolveFieldsToAutoInsert = ({ recipients, fields }: SendFieldsSnapshot) => {
  const fieldsToAutoInsert: Array<{ fieldId: string; customText: string }> = [];

  const hasFieldWithoutRecipient = fields.some(
    (field) => !recipients.some((recipient) => recipient.id === field.recipientId),
  );

  if (hasFieldWithoutRecipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Recipient not found",
    });
  }

  for (const recipient of recipients) {
    const recipientFields = fields.filter((field) => field.recipientId === recipient.id);

    // Run for every recipient, since it also validates the field settings.
    const recipientAutoInsertValues = extractRecipientAutoInsertValues(recipientFields, recipient);

    // Only auto-insert fields if the recipient has not been sent the document yet.
    if (recipient.sendStatus !== SendStatus.SENT) {
      fieldsToAutoInsert.push(...recipientAutoInsertValues);
    }
  }

  return fieldsToAutoInsert;
};

type SigningRequestRecipient = Pick<
  Recipient,
  "role" | "signingOrder" | "signingStatus" | "sendStatus"
>;

type GetSigningRequestRecipientsOptions<T extends SigningRequestRecipient> = {
  envelope: Pick<Envelope, "signatureLevel"> & {
    recipients: Array<T>;
    documentMeta: Pick<DocumentMeta, "signingOrder" | "distributionMethod"> | null;
  };
  sendEmail?: boolean;
};

/**
 * The recipients `sendDocument` emails a signing request to: those in the active signing step who
 * haven't been sent one. Empty when the document is sent without email.
 */
const getSigningRequestRecipients = <T extends SigningRequestRecipient>({
  envelope,
  sendEmail,
}: GetSigningRequestRecipientsOptions<T>) => {
  if (!(sendEmail ?? isSentByEmail(envelope.documentMeta))) {
    return [];
  }

  const recipientsInActiveStep =
    envelope.documentMeta?.signingOrder === DocumentSigningOrder.SEQUENTIAL
      ? getRecipientsInActiveSigningStep(envelope.recipients, {
          strictlySequential: isTspEnvelope(envelope),
        })
      : envelope.recipients;

  return recipientsInActiveStep.filter(
    (recipient) => recipient.sendStatus !== SendStatus.SENT && recipient.role !== RecipientRole.CC,
  );
};

const injectFormValuesIntoDocument = async (
  envelope: Envelope,
  envelopeItem: Pick<EnvelopeItem, "id"> & { documentData: DocumentData },
) => {
  const file = await getFileServerSide(envelopeItem.documentData);

  const prefilled = await insertFormValuesInPdf({
    pdf: toBuffer(file),
    formValues: ZDocumentFormValuesSchema.parse(envelope.formValues ?? {}),
  });

  let fileName = envelope.title;

  if (!envelope.title.endsWith(".pdf")) {
    fileName = `${envelope.title}.pdf`;
  }

  const { documentData: newDocumentData } = await putNormalizedPdfFileServerSide({
    name: fileName,
    type: "application/pdf",
    arrayBuffer: async () => prefilled,
  });

  await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelope.id);

    await tx
      .update(envelopeItems)
      .set({
        documentDataId: newDocumentData.id,
      })
      .where(eq(envelopeItems.id, envelopeItem.id));
  });

  await discardWorkingCopies([envelopeItem.documentData.id]);
};
