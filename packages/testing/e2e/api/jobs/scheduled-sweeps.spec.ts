import { db } from "@db/client";
import { envelopeItems, envelopes, fields, files, recipients } from "@db/schema/index";
import { seedCompletedDocument, seedPendingDocument } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { waitForDevInboxMessage } from "../../fixtures/dev-inbox";
import { triggerScheduled } from "../../fixtures/scheduled";
import { expect, test } from "../../fixtures/test";

// Every sweep in `apps/graffiti/crons` that sends or seals has this schedule, so one trigger runs them all.
const SWEEP_CRON = "*/15 * * * *";

const FILING_SWEEP_CRON = "7 * * * *";

const HOUR_MS = 60 * 60 * 1000;

test("[SWEEPS]: each cron starts its own sweep", async () => {
  const { user: owner, team } = await seedUser();
  const lateSignerEmail = seedTestEmail();
  const dueSignerEmail = seedTestEmail();
  const signedEmail = seedTestEmail();
  const anHourAgo = new Date(Date.now() - HOUR_MS);

  await seedPendingDocument(owner, team.id, [lateSignerEmail, dueSignerEmail]);

  const signedDocument = await seedPendingDocument(owner, team.id, [signedEmail]);

  await db.delete(fields).where(eq(fields.envelopeId, signedDocument.id));
  await db
    .update(recipients)
    .set({
      expiresAt: anHourAgo,
    })
    .where(eq(recipients.email, lateSignerEmail));
  await db
    .update(recipients)
    .set({
      nextReminderAt: anHourAgo,
    })
    .where(eq(recipients.email, dueSignerEmail));
  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
      signedAt: anHourAgo,
    })
    .where(eq(recipients.email, signedEmail));

  await triggerScheduled({ cron: SWEEP_CRON });

  await waitForDevInboxMessage({
    to: owner.email,
    subject: "Signing window expired",
  });
  await waitForDevInboxMessage({
    to: dueSignerEmail,
    subject: "Reminder:",
  });

  await expect
    .poll(
      async () =>
        (
          await db.query.envelopes.findFirst({
            where: eq(envelopes.id, signedDocument.id),
            columns: {
              status: true,
            },
          })
        )?.status,
      { timeout: 30_000 },
    )
    .toBe(DocumentStatus.COMPLETED);
});

test("[SWEEPS]: the hourly cron files a completed contract that was missed", async () => {
  const { user: owner, team } = await seedUser();
  const { id } = await seedCompletedDocument(owner, team.id, [seedTestEmail()]);

  // One run takes the oldest contracts first, and other tests complete theirs at the same time.
  await db
    .update(envelopes)
    .set({
      completedAt: new Date(0),
    })
    .where(eq(envelopes.id, id));

  await triggerScheduled({ cron: FILING_SWEEP_CRON });

  await expect
    .poll(
      async () =>
        await db
          .select({
            teamId: files.teamId,
          })
          .from(files)
          .innerJoin(envelopeItems, eq(envelopeItems.fileId, files.id))
          .where(eq(envelopeItems.envelopeId, id)),
      { timeout: 30_000 },
    )
    .toEqual([{ teamId: team.id }]);
});
