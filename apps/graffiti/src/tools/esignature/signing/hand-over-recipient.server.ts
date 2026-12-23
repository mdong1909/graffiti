import { ReadStatus, SendStatus } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { eq, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";

import type { Tx } from "../../../../db/client";
import {
  cscCredentials,
  cscSessions,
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
 * Puts the recipient's fields back to how they were when the contract was sent.
 */
const resetFieldValues = async (
  tx: Tx,
  { recipient, email }: { recipient: Recipient; email: string },
) => {
  const fieldsToReset = await tx.query.fields.findMany({
    where: eq(fieldsTable.recipientId, recipient.id),
  });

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
