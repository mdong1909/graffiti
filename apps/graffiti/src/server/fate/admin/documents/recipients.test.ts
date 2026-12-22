import { DocumentStatus, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../../db/client";
import { documentAuditLogs, envelopes, fields, recipients } from "../../../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../../db/seed/users";
import { assertFound } from "../../../../../db/seed/utils";
import { createTestDb } from "../../../../../db/testing/test-db";
import { runJobsInProcess } from "../../../jobs/run-jobs-in-process";
import { callFateAs, refusalCodeOf } from "../../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const setStatus = async (envelopeId: string, status: DocumentStatus) => {
  await db
    .update(envelopes)
    .set({
      status,
    })
    .where(eq(envelopes.id, envelopeId));
};

const seedDocument = async (recipientCount: number, status: DocumentStatus) => {
  const { user: owner, team } = await seedUser();
  const emails = Array.from({ length: recipientCount }, () => seedTestEmail());
  const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
    owner,
    teamId: team.id,
    recipients: emails,
  });

  await setStatus(document.id, status);

  return { owner, document, signers };
};

const deleteRecipient = async (id: number, reason = "Removed at the request of the sender") => {
  const { user: admin } = await seedUser();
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

describe("adminRecipient.delete", () => {
  it("removes a recipient from a draft with their fields, and logs who did it", async () => {
    const { emailsTo, startedJobs } = runJobsInProcess();
    const { owner, document, signers } = await seedDocument(2, DocumentStatus.DRAFT);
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

    expect(startedJobs.map(({ name }) => name)).toEqual(["send.admin.recipient.removed.emails"]);
    expect(emailsTo(removed.email)).toEqual([]);
    expect(emailsTo(owner.email)).toHaveLength(1);
    expect(emailsTo(other.email)).toEqual([]);
  });

  it.each([
    { status: DocumentStatus.PENDING, code: "ENVELOPE_LOCKED" },
    { status: DocumentStatus.COMPLETED, code: "ENVELOPE_COMPLETED" },
  ])("keeps a recipient of a $status document, and sends nothing", async ({ status, code }) => {
    const { startedJobs } = runJobsInProcess();
    const { signers } = await seedDocument(2, status);

    const { result } = await deleteRecipient(signers[0].id);

    expect(refusalCodeOf(result)).toBe(code);
    expect(await findRecipient(signers[0].id)).toBeDefined();
    expect(startedJobs).toEqual([]);
  });

  it("refuses an unknown recipient and a blank reason", async () => {
    const { signers } = await seedDocument(1, DocumentStatus.DRAFT);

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
});

describe("adminRecipient.update", () => {
  it("gives a CC who becomes a signer the next place in the signing order", async () => {
    const { user: admin } = await seedUser();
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

    await setStatus(document.document.id, DocumentStatus.DRAFT);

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

  it("refuses once the document is sent", async () => {
    const { user: admin } = await seedUser();
    const { signers } = await seedDocument(1, DocumentStatus.PENDING);

    const result = await callFateAs(admin.id, {
      kind: "mutation",
      name: "adminRecipient.update",
      input: {
        id: signers[0].id,
        email: seedTestEmail(),
      },
      select: ["id"],
    });

    expect(refusalCodeOf(result)).toBe("ENVELOPE_LOCKED");
    expect(await findRecipient(signers[0].id)).toMatchObject({
      email: signers[0].email,
      token: signers[0].token,
    });
  });
});
