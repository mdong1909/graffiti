import {
  resolveNextReminderAt,
  ZEnvelopeReminderSettings,
} from "@graffiti/shared/constants/envelope-reminder.ts";
import {
  DocumentDistributionMethod,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { and, eq, gt, isNotNull, isNull, ne, or } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentMetas, envelopes, recipients } from "../../../../db/schema/index";

/**
 * Compute and store `nextReminderAt` for a single recipient.
 *
 * Pass `resetReminderCount: true` to restart the reminder cycle (e.g. on a
 * manual resend): the count is zeroed and the schedule recomputed as if the
 * request was freshly sent at `sentAt`.
 */
export const updateRecipientNextReminder = async (options: {
  recipientId: number;
  /** The link the email carried. If someone else took over since, their reminders are left alone. */
  recipientToken: string;
  envelopeId: string;
  sentAt: Date;
  lastReminderSentAt: Date | null;
  reminderCount?: number;
  resetReminderCount?: boolean;
  reminderSettings?: ReturnType<typeof ZEnvelopeReminderSettings.parse> | null;
}) => {
  const {
    recipientId,
    recipientToken,
    envelopeId,
    sentAt,
    lastReminderSentAt,
    reminderCount = 0,
    resetReminderCount,
  } = options;

  let settings = options.reminderSettings;

  if (settings === undefined) {
    const documentMeta = await findDocumentMeta(envelopeId);

    settings = documentMeta?.reminderSettings
      ? ZEnvelopeReminderSettings.parse(documentMeta.reminderSettings)
      : null;
  }

  const nextReminderAt = resolveNextReminderAt({
    config: settings,
    sentAt,
    lastReminderSentAt,
    reminderCount: resetReminderCount ? 0 : reminderCount,
  });

  await db
    .update(recipients)
    .set({
      nextReminderAt,
      ...(resetReminderCount ? { reminderCount: 0 } : null),
    })
    .where(and(eq(recipients.id, recipientId), eq(recipients.token, recipientToken)));
};

/**
 * Recompute `nextReminderAt` for all active (unsigned, sent) recipients
 * of a given envelope. Call when document-level reminder settings change.
 */
export const recomputeNextReminderForEnvelope = async (envelopeId: string) => {
  const documentMeta = await findDocumentMeta(envelopeId);

  // No reminders for manually distributed documents.
  const isEmailDistribution = documentMeta?.distributionMethod !== DocumentDistributionMethod.NONE;

  const settings =
    isEmailDistribution && documentMeta?.reminderSettings
      ? ZEnvelopeReminderSettings.parse(documentMeta.reminderSettings)
      : null;

  const now = new Date();

  const activeRecipients = await db
    .select({
      id: recipients.id,
      sentAt: recipients.sentAt,
      lastReminderSentAt: recipients.lastReminderSentAt,
      reminderCount: recipients.reminderCount,
    })
    .from(recipients)
    .where(
      and(
        eq(recipients.envelopeId, envelopeId),
        eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
        eq(recipients.sendStatus, SendStatus.SENT),
        isNotNull(recipients.sentAt),
        ne(recipients.role, RecipientRole.CC),
        // Don't reschedule reminders for recipients whose deadline has passed.
        or(isNull(recipients.expiresAt), gt(recipients.expiresAt, now)),
      ),
    );

  await Promise.all(
    activeRecipients.map(async (recipient) => {
      if (!recipient.sentAt) {
        return;
      }

      const nextReminderAt = resolveNextReminderAt({
        config: settings,
        sentAt: recipient.sentAt,
        lastReminderSentAt: recipient.lastReminderSentAt,
        reminderCount: recipient.reminderCount,
      });

      await db.update(recipients).set({ nextReminderAt }).where(eq(recipients.id, recipient.id));
    }),
  );
};

const findDocumentMeta = async (envelopeId: string) => {
  const [documentMeta] = await db
    .select({
      reminderSettings: documentMetas.reminderSettings,
      distributionMethod: documentMetas.distributionMethod,
    })
    .from(envelopes)
    .leftJoin(documentMetas, eq(documentMetas.id, envelopes.documentMetaId))
    .where(eq(envelopes.id, envelopeId));

  return documentMeta ?? null;
};
