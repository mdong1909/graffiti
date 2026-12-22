import {
  DocumentSigningOrder,
  DocumentStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../../db/client";
import {
  documentAuditLogs,
  documentMetas,
  envelopes,
  fields,
  recipients,
} from "../../../../../db/schema/index";
import {
  seedPendingDocument,
  seedPendingDocumentWithFullFields,
} from "../../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../../db/seed/users";
import { assertFound } from "../../../../../db/seed/utils";
import { createTestDb } from "../../../../../db/testing/test-db";
import { runJobsInProcess } from "../../../jobs/run-jobs-in-process";
import { callFateAs } from "../../call-fate-as";

const SEAL_JOB = "internal.seal-document";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const seedDocument = async (
  recipientCount: number,
  options?: Parameters<typeof seedPendingDocument>[3],
) => {
  const { user: owner, team } = await seedUser();
  const emails = Array.from({ length: recipientCount }, () => seedTestEmail());
  const document = await seedPendingDocument(owner, team.id, emails, options);

  return {
    owner,
    document,
    signers: emails.map((email) =>
      assertFound(
        document.recipients.find((recipient) => recipient.email === email),
        "recipient",
      ),
    ),
  };
};

const deleteRecipient = async (id: number, reason = "Removed at the request of the sender") => {
  const { user: admin } = await seedUser({ isAdmin: true });
  const result = await callFateAs(admin.id, {
    kind: "mutation",
    name: "adminRecipient.delete",
    input: {
      id,
      reason,
    },
    select: ["id"],
  });

  return { admin, result };
};

const findRecipient = async (id: number) =>
  await db.query.recipients.findFirst({
    where: eq(recipients.id, id),
  });

const markSigned = async (id: number) => {
  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
      signedAt: new Date(),
    })
    .where(eq(recipients.id, id));
};

const findStatus = async (envelopeId: string) => {
  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
  });

  return envelope?.status;
};

describe("adminRecipient.delete", () => {
  it("removes a recipient who opened the document and filled fields, and logs who did it", async () => {
    const { emailsTo, startedJobs } = runJobsInProcess();
    const { owner, document, signers } = await seedDocument(2);
    const [removed, other] = signers;

    expect(await db.$count(fields, eq(fields.recipientId, removed.id))).toBeGreaterThan(0);

    const { admin, result } = await deleteRecipient(removed.id);

    expect(result).toMatchObject({ ok: true });
    expect(await db.$count(fields, eq(fields.recipientId, removed.id))).toBe(0);

    const remaining = await db.query.recipients.findMany({
      where: eq(recipients.envelopeId, document.id),
    });

    expect(remaining.map(({ email }) => email)).toEqual([other.email]);

    const auditLog = await db.query.documentAuditLogs.findFirst({
      where: and(
        eq(documentAuditLogs.envelopeId, document.id),
        eq(documentAuditLogs.type, "RECIPIENT_DELETED"),
      ),
    });

    expect(auditLog).toMatchObject({
      userId: admin.id,
      email: admin.email,
      data: {
        recipientId: removed.id,
        recipientEmail: removed.email,
        removedByAdmin: true,
        reason: "Removed at the request of the sender",
      },
    });

    expect(await findStatus(document.id)).toBe(DocumentStatus.PENDING);
    expect(startedJobs.map(({ name }) => name)).toEqual(["send.admin.recipient.removed.emails"]);
    expect(emailsTo(removed.email)).toHaveLength(1);
    expect(emailsTo(owner.email)).toHaveLength(1);
    expect(emailsTo(other.email)).toEqual([]);
  });

  it("keeps a recipient who has signed, and sends nothing", async () => {
    const { startedJobs } = runJobsInProcess();
    const { signers } = await seedDocument(2);

    await markSigned(signers[0].id);

    const { result } = await deleteRecipient(signers[0].id);

    expect(result).toMatchObject({ ok: false, error: { code: "BAD_REQUEST" } });
    expect(await findRecipient(signers[0].id)).toBeDefined();
    expect(startedJobs).toEqual([]);
  });

  it("keeps a recipient of a completed document", async () => {
    const { startedJobs } = runJobsInProcess();
    const { signers } = await seedDocument(1, {
      createDocumentOptions: {
        status: DocumentStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    const { result } = await deleteRecipient(signers[0].id);

    expect(result).toMatchObject({ ok: false, error: { code: "BAD_REQUEST" } });
    expect(await findRecipient(signers[0].id)).toBeDefined();
    expect(startedJobs).toEqual([]);
  });

  it("refuses an unknown recipient and a blank reason", async () => {
    const { signers } = await seedDocument(1);

    expect((await deleteRecipient(999_999_999)).result).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect((await deleteRecipient(signers[0].id, "   ")).result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
    expect(await findRecipient(signers[0].id)).toBeDefined();
  });

  it("starts sealing once everyone left has signed", async () => {
    const { startedJobs } = runJobsInProcess({ hold: [SEAL_JOB] });
    const { document, signers } = await seedDocument(2);
    const [signed, blocking] = signers;

    await markSigned(signed.id);

    expect((await deleteRecipient(blocking.id)).result).toMatchObject({ ok: true });
    expect(startedJobs.filter(({ name }) => name === SEAL_JOB)).toMatchObject([
      { payload: { envelopeId: document.id } },
    ]);
  });

  it("doesn't seal a document that has no signers left", async () => {
    const { startedJobs } = runJobsInProcess({ hold: [SEAL_JOB] });
    const { document, signers } = await seedDocument(1);

    expect((await deleteRecipient(signers[0].id)).result).toMatchObject({ ok: true });
    expect(await findStatus(document.id)).toBe(DocumentStatus.PENDING);
    expect(startedJobs.map(({ name }) => name)).not.toContain(SEAL_JOB);
  });

  it("emails the next recipient, and only that one, when signing is in order", async () => {
    const { emailsTo } = runJobsInProcess();
    const { document, signers } = await seedDocument(3);
    const [first, second, third] = signers;

    await db
      .update(documentMetas)
      .set({
        signingOrder: DocumentSigningOrder.SEQUENTIAL,
      })
      .where(eq(documentMetas.id, document.documentMetaId));

    for (const [index, { id }] of signers.entries()) {
      await db
        .update(recipients)
        .set({
          signingOrder: index + 1,
          ...(index === 0
            ? { sendStatus: SendStatus.SENT }
            : { sendStatus: SendStatus.NOT_SENT, sentAt: null }),
        })
        .where(eq(recipients.id, id));
    }

    expect((await deleteRecipient(first.id)).result).toMatchObject({ ok: true });

    const left = await db.query.recipients.findMany({
      where: eq(recipients.envelopeId, document.id),
      orderBy: asc(recipients.signingOrder),
    });

    expect(left.map(({ sendStatus }) => sendStatus)).toEqual([
      SendStatus.SENT,
      SendStatus.NOT_SENT,
    ]);
    expect(emailsTo(second.email)).toHaveLength(1);
    expect(emailsTo(third.email)).toEqual([]);
  });
});

describe("adminRecipient.update", () => {
  it("gives a CC who becomes a signer the next place in the signing order", async () => {
    const { user: admin } = await seedUser({ isAdmin: true });
    const { user: owner, team } = await seedUser();
    const document = await seedPendingDocumentWithFullFields({
      owner,
      teamId: team.id,
      recipients: ["signer@test.graffiti.test", "copied@test.graffiti.test"],
      recipientsCreateOptions: [
        { signingOrder: 1 },
        { role: RecipientRole.CC, signingOrder: null },
      ],
      fields: [],
    });
    const copied = assertFound(
      document.recipients.find(({ role }) => role === RecipientRole.CC),
      "CC recipient",
    );

    const result = await callFateAs(admin.id, {
      kind: "mutation",
      name: "adminRecipient.update",
      input: {
        id: copied.id,
        role: RecipientRole.SIGNER,
      },
      select: ["id"],
    });

    expect(result).toMatchObject({ ok: true });
    expect(await findRecipient(copied.id)).toMatchObject({
      role: RecipientRole.SIGNER,
      signingOrder: 2,
    });
  });
});
