import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { DocumentSigningOrder, SendStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentMetas, recipients } from "../../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { completeRecipientSigning } from "./complete-recipient-signing.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let emailsTo: ReturnType<typeof runJobsInProcess>["emailsTo"];

beforeAll(async () => {
  testDb = await createTestDb();
  ({ emailsTo } = runJobsInProcess({ hold: ["internal.seal-document"] }));
});

afterAll(async () => {
  await testDb.dispose();
});

/** A sent document signed in steps, where only the first step has been asked to sign. It has no fields to fill. */
const seedSteps = async (steps: Array<{ signingOrder: number; signingStatus?: SigningStatus }>) => {
  const { user: owner, team } = await seedUser();
  const { document } = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
    recipients: steps.map(() => seedTestEmail()),
    recipientsCreateOptions: steps.map((step) => ({
      sendStatus: step.signingOrder === 1 ? SendStatus.SENT : SendStatus.NOT_SENT,
      ...step,
    })),
    fields: [],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const findRecipients = async () =>
    await db.query.recipients.findMany({
      where: eq(recipients.envelopeId, document.id),
      orderBy: asc(recipients.id),
    });

  const signers = await findRecipients();

  return {
    findRecipients,
    complete: async (index: number) =>
      await completeRecipientSigning({
        token: signers[index].token,
        envelopeId: document.id,
        agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
        requestMetadata: {},
      }),
    /** How many signing requests each recipient got, and whether they are marked as sent. */
    findRequests: async () =>
      (await findRecipients()).map(({ email, sendStatus, sentAt }) => ({
        emails: emailsTo(email).length,
        sent: sendStatus === SendStatus.SENT && sentAt !== null,
      })),
  };
};

const ASKED = { emails: 1, sent: true };
const NOT_ASKED = { emails: 0, sent: false };

describe("completeDocumentWithToken", () => {
  it("asks everyone in the next step to sign, and the step after once all of them have", async () => {
    const { complete, findRequests } = await seedSteps([
      { signingOrder: 1 },
      { signingOrder: 2 },
      { signingOrder: 2 },
      { signingOrder: 3 },
    ]);

    await complete(0);
    expect((await findRequests()).slice(1)).toEqual([ASKED, ASKED, NOT_ASKED]);

    await complete(1);
    expect((await findRequests()).slice(2)).toEqual([ASKED, NOT_ASKED]);

    await complete(2);
    expect((await findRequests()).slice(3)).toEqual([ASKED]);
  });

  // The document stays pending until the seal job has marked it rejected.
  it("asks nobody to sign once someone in the next step has rejected", async () => {
    const { complete, findRequests, findRecipients } = await seedSteps([
      { signingOrder: 1 },
      { signingOrder: 2, signingStatus: SigningStatus.REJECTED },
      { signingOrder: 3 },
    ]);

    await complete(0);

    expect((await findRequests()).slice(1)).toEqual([NOT_ASKED, NOT_ASKED]);
    expect((await findRecipients())[1].signingStatus).toBe(SigningStatus.REJECTED);
  });
});
