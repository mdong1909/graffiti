import { FieldType, ReadStatus, SendStatus } from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { parseDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, desc, eq, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";

import type { Tx } from "../../../../db/client";
import {
  cscCredentials,
  cscSessions,
  documentAuditLogs,
  fields as fieldsTable,
  identityConfirmations,
  recipients,
  signatures,
} from "../../../../db/schema/index";
import { extractRecipientAutoInsertValues } from "../documents/auto-insert-values.server";
import { getLinkAfterEmailChange, linkRecipientsToAccounts } from "./link-recipients.server";

type HandOverRecipientOptions = {
  /** As read after the envelope's lock, and not signed yet. */
  recipient: Recipient;
  person: {
    name: string;
    email: string;
  };
  expiresAt: Date | null;
};

/**
 * Gives a recipient's place on a sent contract to someone else. Their role, order and fields stay. The link changes, so
 * the old one stops, and everything the previous person did or proved goes. Take the envelope's lock first.
 *
 * The recipient keeps its id, because the signature anchors in the PDF of a remotely signed contract are named by it.
 */
export const handOverRecipient = async (
  tx: Tx,
  { recipient, person, expiresAt }: HandOverRecipientOptions,
) => {
  await tx
    .update(recipients)
    .set({
      name: person.name,
      email: person.email,
      userId: getLinkAfterEmailChange(recipient, person.email),
      token: nanoid(),
      readStatus: ReadStatus.NOT_OPENED,
      sendStatus: SendStatus.NOT_SENT,
      sentAt: null,
      lastReminderSentAt: null,
      nextReminderAt: null,
      reminderCount: 0,
      expiresAt,
      expirationNotifiedAt: null,
      documentDeletedAt: null,
    })
    .where(eq(recipients.id, recipient.id));

  await linkRecipientsToAccounts(tx, eq(recipients.id, recipient.id));

  await tx.delete(identityConfirmations).where(eq(identityConfirmations.recipientId, recipient.id));
  await tx.delete(cscSessions).where(eq(cscSessions.recipientId, recipient.id));
  await tx.delete(cscCredentials).where(eq(cscCredentials.recipientId, recipient.id));

  await resetFieldValues(tx, {
    recipient,
    email: person.email,
  });

  const [updatedRecipient] = await tx
    .select()
    .from(recipients)
    .where(eq(recipients.id, recipient.id));

  return updatedRecipient;
};

/**
 * Puts the recipient's fields back to how they were when the contract was sent, except for what an assistant filled in
 * for them.
 */
const resetFieldValues = async (
  tx: Tx,
  { recipient, email }: { recipient: Recipient; email: string },
) => {
  const recipientFields = await tx.query.fields.findMany({
    where: eq(fieldsTable.recipientId, recipient.id),
  });

  const prefilledGroups = await findGroupsPrefilledByAssistant(tx, {
    envelopeId: recipient.envelopeId,
    recipientFields,
  });

  const fieldsToReset = recipientFields.filter((field) => !prefilledGroups.has(toGroupKey(field)));

  if (fieldsToReset.length === 0) {
    return;
  }

  const fieldIds = fieldsToReset.map((field) => field.id);

  await tx.delete(signatures).where(inArray(signatures.fieldId, fieldIds));

  await tx
    .update(fieldsTable)
    .set({
      customText: "",
      inserted: false,
    })
    .where(inArray(fieldsTable.id, fieldIds));

  const defaultValues = extractRecipientAutoInsertValues(fieldsToReset, {
    id: recipient.id,
    email,
  });

  for (const { fieldId, customText } of defaultValues) {
    await tx
      .update(fieldsTable)
      .set({
        customText,
        inserted: true,
      })
      .where(eq(fieldsTable.id, fieldId));
  }
};

// These say who the signer is, so they never carry over, whoever filled them in.
const IDENTITY_FIELD_TYPES: ReadonlySet<string> = new Set([
  FieldType.SIGNATURE,
  FieldType.FREE_SIGNATURE,
  FieldType.INITIALS,
  FieldType.NAME,
  FieldType.EMAIL,
]);

const findGroupsPrefilledByAssistant = async (
  tx: Tx,
  { envelopeId, recipientFields }: { envelopeId: string; recipientFields: Array<Field> },
) => {
  const rows = await tx.query.documentAuditLogs.findMany({
    where: and(
      eq(documentAuditLogs.envelopeId, envelopeId),
      inArray(documentAuditLogs.type, [
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_PREFILLED,
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED,
      ]),
    ),
    orderBy: desc(documentAuditLogs.createdAt),
  });

  const lastChangeByGroup = new Map<string, string>();

  for (const row of rows) {
    const log = parseDocumentAuditLogData(row);

    const fieldId =
      log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_PREFILLED ||
      log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED
        ? log.data.fieldId
        : log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED
          ? log.data.fieldId
          : null;

    const field = recipientFields.find(({ id }) => id === fieldId);

    if (field && !lastChangeByGroup.has(toGroupKey(field))) {
      lastChangeByGroup.set(toGroupKey(field), log.type);
    }
  }

  return new Set(
    recipientFields
      .filter(
        (field) =>
          !IDENTITY_FIELD_TYPES.has(field.type) &&
          lastChangeByGroup.get(toGroupKey(field)) ===
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_PREFILLED,
      )
      .map(toGroupKey),
  );
};

const toGroupKey = (field: Pick<Field, "id" | "groupId">) => field.groupId ?? field.id;
