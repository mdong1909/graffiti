import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { recipients } from "../../../db/schema/index";
import { seedPendingDocument } from "../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { jobs } from "./client";
import { CRON_JOB_NAMES } from "./cron-jobs";
import { runJobsInProcess } from "./run-jobs-in-process";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const HOUR_MS = 60 * 60 * 1000;

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS);

const updateRecipient = async (email: string, values: Partial<typeof recipients.$inferInsert>) => {
  await db.update(recipients).set(values).where(eq(recipients.email, email));
};

describe("scheduled sweeps", () => {
  it("tell the owner once that a signing deadline has passed", async () => {
    const { emailsTo } = runJobsInProcess();
    const { user: owner, team } = await seedUser();
    const signerEmail = seedTestEmail();

    await seedPendingDocument(owner, team.id, [signerEmail, seedTestEmail()]);
    await updateRecipient(signerEmail, { expiresAt: hoursFromNow(-1) });

    for (let run = 0; run < 2; run += 1) {
      await jobs.triggerJob({
        name: CRON_JOB_NAMES.expireRecipientsSweep,
        payload: {},
      });
    }

    expect(emailsTo(owner.email)).toEqual([
      expect.objectContaining({ subject: expect.stringContaining("Signing window expired") }),
    ]);
  });

  it("remind a signer when it is due, unless their deadline has passed", async () => {
    const { emailsTo } = runJobsInProcess();
    const { user: owner, team } = await seedUser();
    const [due, late, notDue] = [seedTestEmail(), seedTestEmail(), seedTestEmail()];

    await seedPendingDocument(owner, team.id, [due, late, notDue]);
    await updateRecipient(due, { nextReminderAt: hoursFromNow(-1) });
    await updateRecipient(late, {
      nextReminderAt: hoursFromNow(-1),
      expiresAt: hoursFromNow(-1),
    });
    await updateRecipient(notDue, { nextReminderAt: hoursFromNow(1) });

    await jobs.triggerJob({
      name: CRON_JOB_NAMES.sendSigningRemindersSweep,
      payload: {},
    });

    expect(emailsTo(due)).toEqual([
      expect.objectContaining({ subject: expect.stringContaining("Reminder:") }),
    ]);
    expect(emailsTo(late)).toEqual([]);
    expect(emailsTo(notDue)).toEqual([]);
  });

  it("seal a fully signed document only once its usual seal job has had time to run", async () => {
    const { startedJobs } = runJobsInProcess({ hold: ["internal.seal-document"] });
    const { user: owner, team } = await seedUser();

    const seedSignedDocument = async (signedAt: Date) => {
      const email = seedTestEmail();
      const document = await seedPendingDocument(owner, team.id, [email]);

      await updateRecipient(email, { signingStatus: SigningStatus.SIGNED, signedAt });

      return document;
    };

    const stuck = await seedSignedDocument(hoursFromNow(-1));

    await seedSignedDocument(new Date());

    const [signed, unsigned] = [seedTestEmail(), seedTestEmail()];

    await seedPendingDocument(owner, team.id, [signed, unsigned]);
    await updateRecipient(signed, {
      signingStatus: SigningStatus.SIGNED,
      signedAt: hoursFromNow(-1),
    });
    await updateRecipient(unsigned, { signedAt: null });

    await jobs.triggerJob({
      name: CRON_JOB_NAMES.sealDocumentSweep,
      payload: {},
    });

    expect(startedJobs.filter(({ name }) => name === "internal.seal-document")).toMatchObject([
      { payload: { envelopeId: stuck.id } },
    ]);
  });
});
