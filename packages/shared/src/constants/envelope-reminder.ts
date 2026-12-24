import { Duration } from "luxon";

const DAYS_BEFORE_FIRST_REMINDER = 3;
const DAYS_BETWEEN_REMINDERS = 7;

/**
 * Hard upper bound on the window in which automated reminders may be sent,
 * measured from the moment the signing request was first sent to the
 * recipient.
 */
const MAX_REMINDER_WINDOW_DAYS = 30;

/**
 * Maximum number of automated reminders sent to a recipient before reminders
 * stop. A manual resend resets the count, re-arming reminders.
 */
const MAX_REMINDERS_BEFORE_RESEND = 5;

type ResolveNextReminderAtOptions = {
  /** When the signing request was sent to this specific recipient. */
  sentAt: Date;
  lastReminderSentAt: Date | null;
  reminderCount: number;
};

/**
 * When to remind a recipient next, or null once either cap is hit. Every contract follows the same schedule.
 */
export const resolveNextReminderAt = ({
  sentAt,
  lastReminderSentAt,
  reminderCount,
}: ResolveNextReminderAtOptions): Date | null => {
  if (reminderCount >= MAX_REMINDERS_BEFORE_RESEND) {
    return null;
  }

  const nextReminderAt = lastReminderSentAt
    ? addDays(lastReminderSentAt, DAYS_BETWEEN_REMINDERS)
    : addDays(sentAt, DAYS_BEFORE_FIRST_REMINDER);

  return nextReminderAt > addDays(sentAt, MAX_REMINDER_WINDOW_DAYS) ? null : nextReminderAt;
};

const addDays = (date: Date, days: number) =>
  new Date(date.getTime() + Duration.fromObject({ days }).toMillis());
