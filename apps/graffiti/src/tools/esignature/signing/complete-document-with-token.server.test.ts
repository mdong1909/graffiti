import { DocumentSigningOrder, SendStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentAuditLogs, documentMetas, recipients } from "../../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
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
    teamId: team.id,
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
      allowDictateNextSigner: true,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const findRecipients = async () =>
    await db.query.recipients.findMany({
      where: eq(recipients.envelopeId, document.id),
      orderBy: asc(recipients.id),
    });

  const signers = await findRecipients();

  return {
    teamId: team.id,
    signers,
    findRecipients,
    complete: async (index: number, nextSigner?: { name: string; email: string }) =>
      await completeRecipientSigning({
        token: signers[index].token,
        envelopeId: document.id,
        nextSigner,
        requestMetadata: {},
      }),
    /** How many signing requests each recipient got, and whether they are marked as sent. */
    findRequests: async () =>
      (await findRecipients()).map(({ email, sendStatus, sentAt }) => ({
        emails: emailsTo(email).length,
        sent: sendStatus === SendStatus.SENT && sentAt !== null,
      })),
    countRecipientUpdates: async () =>
      await db.$count(
        documentAuditLogs,
        and(
          eq(documentAuditLogs.envelopeId, document.id),
          eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED),
        ),
      ),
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

  describe("naming the next signer", () => {
    it("is ignored when the next step has several signers", async () => {
      const { signers, complete, findRequests, findRecipients, countRecipientUpdates } =
        await seedSteps([{ signingOrder: 1 }, { signingOrder: 2 }, { signingOrder: 2 }]);

      await complete(0, { name: "Someone else", email: seedTestEmail() });

      expect((await findRecipients()).map(({ email }) => email)).toEqual(
        signers.map(({ email }) => email),
      );
      expect(await countRecipientUpdates()).toBe(0);
      expect((await findRequests()).slice(1)).toEqual([ASKED, ASKED]);
    });

    it("counts only from the last signer of a step", async () => {
      const { signers, complete, findRequests, findRecipients, countRecipientUpdates } =
        await seedSteps([{ signingOrder: 1 }, { signingOrder: 1 }, { signingOrder: 2 }]);
      const nextSigner = { name: "Someone else", email: seedTestEmail() };

      await complete(0, nextSigner);

      expect((await findRecipients())[2]).toEqual(signers[2]);
      expect(await countRecipientUpdates()).toBe(0);

      await complete(1, nextSigner);

      const named = (await findRecipients())[2];

      expect(named).toMatchObject(nextSigner);
      // Whoever holds the link of the person first asked must not be able to sign.
      expect(named.token).not.toBe(signers[2].token);
      expect(await countRecipientUpdates()).toBe(1);
      expect((await findRequests())[2]).toEqual(ASKED);
      expect(emailsTo(signers[2].email)).toEqual([]);
    });

    it("keeps the link when only the name is corrected", async () => {
      const { signers, complete, findRecipients } = await seedSteps([
        { signingOrder: 1 },
        { signingOrder: 2 },
      ]);

      await complete(0, { name: "Right Name", email: signers[1].email });

      expect((await findRecipients())[1]).toMatchObject({
        name: "Right Name",
        token: signers[1].token,
      });
    });

    it("links a member named by a vendor, without telling the vendor", async () => {
      const { complete, findRecipients, teamId } = await seedSteps([
        { signingOrder: 1 },
        { signingOrder: 2 },
      ]);
      const council = await seedTeamMember({ teamId });

      expect(await complete(0, { name: "Council", email: council.email })).toEqual({
        status: "SIGNED",
      });
      expect((await findRecipients())[1]).toMatchObject({
        email: council.email,
        userId: council.id,
      });
    });

    it("never takes a contract away from a member, and gives no error that says so", async () => {
      const { signers, complete, findRecipients, teamId } = await seedSteps([
        { signingOrder: 1 },
        { signingOrder: 2 },
      ]);
      const council = await seedTeamMember({ teamId });

      await db
        .update(recipients)
        .set({
          email: council.email,
        })
        .where(eq(recipients.id, signers[1].id));

      expect(await complete(0, { name: "Someone else", email: seedTestEmail() })).toEqual({
        status: "SIGNED",
      });
      expect((await findRecipients())[1].email).toBe(council.email);
    });
  });
});
