import { describe, expect, it } from "vite-plus/test";

import { resolveNextReminderAt } from "./envelope-reminder.ts";

const sentAt = new Date("2026-12-01T09:00:00Z");

describe("resolveNextReminderAt", () => {
  it("reminds after 3 days, then every 7, and stops before the link expires", () => {
    const reminders: Array<string> = [];
    let lastReminderSentAt: Date | null = null;
    let next = resolveNextReminderAt({ sentAt, lastReminderSentAt, reminderCount: 0 });

    while (next) {
      reminders.push(next.toISOString().slice(0, 10));
      lastReminderSentAt = next;
      next = resolveNextReminderAt({
        sentAt,
        lastReminderSentAt,
        reminderCount: reminders.length,
      });
    }

    expect(reminders).toEqual(["2026-12-04", "2026-12-11", "2026-12-18", "2026-12-25"]);
  });

  it("stops after five reminders, however recent the request is", () => {
    expect(
      resolveNextReminderAt({ sentAt, lastReminderSentAt: sentAt, reminderCount: 5 }),
    ).toBeNull();
  });
});
