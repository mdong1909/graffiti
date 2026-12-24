import { resolveNextReminderAt } from "@graffiti/shared/constants/envelope-reminder.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";

type UpdateRecipientNextReminderOptions = {
  recipientId: number;
  /** The link the email carried. If someone else took over since, their reminders are left alone. */
  recipientToken: string;
  sentAt: Date;
  lastReminderSentAt: Date | null;
  reminderCount?: number;
  resetReminderCount?: boolean;
};

/**
 * Compute and store `nextReminderAt` for a single recipient.
 *
 * Pass `resetReminderCount: true` to restart the reminder cycle (e.g. on a
 * manual resend): the count is zeroed and the schedule recomputed as if the
 * request was freshly sent at `sentAt`.
 */
export const updateRecipientNextReminder = async ({
  recipientId,
  recipientToken,
  sentAt,
  lastReminderSentAt,
  reminderCount = 0,
  resetReminderCount,
}: UpdateRecipientNextReminderOptions) => {
  const nextReminderAt = resolveNextReminderAt({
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
