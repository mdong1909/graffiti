import { DocumentStatus, SigningStatus } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopes, fields, recipients } from "@graffiti/db/schema";
import { seedPendingDocument } from "@graffiti/db/seed/documents";
import { seedTestEmail, seedUser } from "@graffiti/db/seed/users";
import { eq } from "drizzle-orm";

import {
  expectDevInboxMessageCount,
  getDevInboxLink,
  waitForDevInboxMessage,
} from "../../fixtures/dev-inbox";
import { triggerScheduled } from "../../fixtures/scheduled";
import { expect, test } from "../../fixtures/test";

// Every file in `apps/graffiti/crons` has this schedule, so one trigger runs all the sweeps.
const SWEEP_CRON = "*/15 * * * *";

const HOUR_MS = 60 * 60 * 1000;

test("[SWEEPS]: an expired signing deadline is reported to the owner once", async () => {
  const { user: owner, team } = await seedUser();

  const document = await seedPendingDocument(owner, team.id, [seedTestEmail()]);

  await db
    .update(recipients)
    .set({
      expiresAt: new Date(Date.now() - HOUR_MS),
    })
    .where(eq(recipients.envelopeId, document.id));

  await triggerScheduled({ cron: SWEEP_CRON });

  await waitForDevInboxMessage({
    to: owner.email,
    subject: "Signing window expired",
  });

  await triggerScheduled({ cron: SWEEP_CRON });
  await expectDevInboxMessageCount(owner.email, 1);
});

test("[SWEEPS]: a due reminder reaches the signer, but not one whose deadline has passed", async () => {
  const { user: owner, team } = await seedUser();
  const signerEmail = seedTestEmail();
  const lateSignerEmail = seedTestEmail();

  const document = await seedPendingDocument(owner, team.id, [signerEmail, lateSignerEmail]);

  await db
    .update(recipients)
    .set({
      nextReminderAt: new Date(Date.now() - HOUR_MS),
    })
    .where(eq(recipients.envelopeId, document.id));

  await db
    .update(recipients)
    .set({
      expiresAt: new Date(Date.now() - HOUR_MS),
    })
    .where(eq(recipients.email, lateSignerEmail));

  await triggerScheduled({ cron: SWEEP_CRON });

  const token = document.recipients.find(({ email }) => email === signerEmail)?.token;

  await getDevInboxLink({
    to: signerEmail,
    subject: "Reminder:",
    pathIncludes: `/sign/${token}`,
  });

  await expectDevInboxMessageCount(lateSignerEmail, 0);
});

test("[SWEEPS]: a document everyone signed but that was never sealed gets completed", async () => {
  const { user: owner, team } = await seedUser();

  const document = await seedPendingDocument(owner, team.id, [seedTestEmail()]);

  await db.delete(fields).where(eq(fields.envelopeId, document.id));

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
      signedAt: new Date(Date.now() - HOUR_MS),
    })
    .where(eq(recipients.envelopeId, document.id));

  await triggerScheduled({ cron: SWEEP_CRON });

  await expect
    .poll(
      async () =>
        (
          await db.query.envelopes.findFirst({
            where: eq(envelopes.id, document.id),
            columns: {
              status: true,
            },
          })
        )?.status,
      { timeout: 30_000 },
    )
    .toBe(DocumentStatus.COMPLETED);
});
