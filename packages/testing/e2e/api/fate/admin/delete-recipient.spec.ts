import {
  DocumentSigningOrder,
  DocumentStatus,
  SendStatus,
  SigningStatus,
} from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import {
  documentAuditLogs,
  documentMetas,
  envelopes,
  fields,
  recipients,
} from "@graffiti/db/schema";
import { seedPendingDocument } from "@graffiti/db/seed/documents";
import { seedTestEmail, seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { and, count, eq } from "drizzle-orm";
import type { Page } from "../../../fixtures/test";
import { expect, test } from "../../../fixtures/test";

import { apiSignin } from "../../../fixtures/authentication";
import { expectDevInboxMessageCount, waitForDevInboxMessage } from "../../../fixtures/dev-inbox";
import { callFate } from "../../../fixtures/fate";

test.describe.configure({ mode: "parallel" });

const callDeleteRecipient = async (page: Page, input: { id: number; reason?: string }) =>
  await callFate(page, {
    kind: "mutation",
    name: "adminRecipient.delete",
    input: {
      reason: "Removed at the request of the sender",
      ...input,
    },
    select: ["id"],
  });

const findRecipient = async (recipientId: number) =>
  await db.query.recipients.findFirst({
    where: eq(recipients.id, recipientId),
  });

const getEnvelope = async (envelopeId: string) =>
  assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
    }),
    "envelope",
  );

// ─── Access control ──────────────────────────────────────────────────────────

test("[ADMIN][FATE][DELETE_RECIPIENT]: unauthenticated request is refused", async ({ page }) => {
  const { user: owner, team } = await seedUser();
  const document = await seedPendingDocument(owner, team.id, ["recipient@test.graffiti.test"]);

  const recipient = document.recipients[0];

  const res = await callDeleteRecipient(page, { id: recipient.id });

  expect(res).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });

  const stillExists = await findRecipient(recipient.id);
  expect(stillExists).toBeDefined();
});

test("[ADMIN][FATE][DELETE_RECIPIENT]: non-admin authenticated user is refused", async ({
  page,
}) => {
  const { user: nonAdminUser } = await seedUser({ isAdmin: false });
  const { user: owner, team } = await seedUser();
  const document = await seedPendingDocument(owner, team.id, ["recipient@test.graffiti.test"]);

  const recipient = document.recipients[0];

  await apiSignin({ page, email: nonAdminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: recipient.id });

  expect(res).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });

  const stillExists = await findRecipient(recipient.id);
  expect(stillExists).toBeDefined();
});

// ─── Behaviour ───────────────────────────────────────────────────────────────

test("[ADMIN][FATE][DELETE_RECIPIENT]: admin can remove a recipient who has opened the document and inserted fields", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  const recipientEmail = "recipient@test.graffiti.test";

  // Seeded recipients are OPENED with an inserted field, which the non-admin flow refuses to delete.
  const document = await seedPendingDocument(owner, team.id, [
    recipientEmail,
    "other@test.graffiti.test",
  ]);

  const recipient = document.recipients.find((r) => r.email === recipientEmail);

  if (!recipient) {
    throw new Error("Recipient not seeded");
  }

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: recipient.id });

  expect(res.ok).toBe(true);

  const deletedRecipient = await findRecipient(recipient.id);
  expect(deletedRecipient).toBeUndefined();

  const [{ remainingFields }] = await db
    .select({ remainingFields: count() })
    .from(fields)
    .where(eq(fields.recipientId, recipient.id));
  expect(remainingFields).toBe(0);

  const remainingRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, document.id),
  });
  expect(remainingRecipients).toHaveLength(1);
  expect(remainingRecipients[0].email).toBe("other@test.graffiti.test");

  const auditLog = await db.query.documentAuditLogs.findFirst({
    where: and(
      eq(documentAuditLogs.envelopeId, document.id),
      eq(documentAuditLogs.type, "RECIPIENT_DELETED"),
    ),
  });

  expect(auditLog).toBeDefined();
  expect(auditLog?.userId).toBe(adminUser.id);
  expect(auditLog?.email).toBe(adminUser.email);
  expect(auditLog?.data).toMatchObject({
    recipientId: recipient.id,
    recipientEmail,
    removedByAdmin: true,
    reason: "Removed at the request of the sender",
  });

  // Parallel signing with a signer still pending: nothing to seal or advance.
  expect((await getEnvelope(document.id)).status).toBe(DocumentStatus.PENDING);
  await expectDevInboxMessageCount("other@test.graffiti.test", 0);

  await waitForDevInboxMessage({ to: recipientEmail });
});

test("[ADMIN][FATE][DELETE_RECIPIENT]: admin cannot remove a recipient who has completed signing", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  // The dev inbox is shared by parallel tests, so the zero-count check needs an address no other test mails.
  const recipientEmail = seedTestEmail();

  const document = await seedPendingDocument(owner, team.id, [
    recipientEmail,
    "other@test.graffiti.test",
  ]);

  const recipient = document.recipients.find((r) => r.email === recipientEmail);

  if (!recipient) {
    throw new Error("Recipient not seeded");
  }

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
      signedAt: new Date(),
    })
    .where(eq(recipients.id, recipient.id));

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: recipient.id });

  expect(res).toMatchObject({
    ok: false,
    error: {
      code: "BAD_REQUEST",
    },
  });

  const stillExists = await findRecipient(recipient.id);
  expect(stillExists).toBeDefined();

  await expectDevInboxMessageCount(recipientEmail, 0);
});

test("[ADMIN][FATE][DELETE_RECIPIENT]: admin cannot remove a recipient from a completed document", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  const recipientEmail = "recipient@test.graffiti.test";

  const document = await seedPendingDocument(owner, team.id, [recipientEmail], {
    createDocumentOptions: {
      status: DocumentStatus.COMPLETED,
      completedAt: new Date(),
    },
  });

  const recipient = document.recipients[0];

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: recipient.id });

  expect(res).toMatchObject({
    ok: false,
    error: {
      code: "BAD_REQUEST",
    },
  });

  const stillExists = await findRecipient(recipient.id);
  expect(stillExists).toBeDefined();
});

test("[ADMIN][FATE][DELETE_RECIPIENT]: unknown recipient is not found", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: 999_999_999 });

  expect(res).toMatchObject({
    ok: false,
    error: {
      code: "NOT_FOUND",
    },
  });
});

test("[ADMIN][FATE][DELETE_RECIPIENT]: a missing reason is refused", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();
  const document = await seedPendingDocument(owner, team.id, ["recipient@test.graffiti.test"]);

  const recipient = document.recipients[0];

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: recipient.id, reason: "   " });

  expect(res).toMatchObject({
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
    },
  });

  const stillExists = await findRecipient(recipient.id);
  expect(stillExists).toBeDefined();
});

test("[ADMIN][FATE][DELETE_RECIPIENT]: document is sealed when every remaining signer has already signed", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  const document = await seedPendingDocument(owner, team.id, [
    "signed@test.graffiti.test",
    "blocking@test.graffiti.test",
  ]);

  const signedRecipient = document.recipients.find((r) => r.email === "signed@test.graffiti.test");
  const blockingRecipient = document.recipients.find(
    (r) => r.email === "blocking@test.graffiti.test",
  );

  if (!signedRecipient || !blockingRecipient) {
    throw new Error("Recipients not seeded");
  }

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
      signedAt: new Date(),
    })
    .where(eq(recipients.id, signedRecipient.id));

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: blockingRecipient.id });

  expect(res.ok).toBe(true);

  await expect
    .poll(
      async () => {
        const envelope = await getEnvelope(document.id);

        return envelope.status;
      },
      { timeout: 30_000 },
    )
    .toBe(DocumentStatus.COMPLETED);
});

test("[ADMIN][FATE][DELETE_RECIPIENT]: document with no remaining signers is not sealed", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  const document = await seedPendingDocument(owner, team.id, ["only@test.graffiti.test"]);

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: document.recipients[0].id });

  expect(res.ok).toBe(true);

  const envelope = await getEnvelope(document.id);
  expect(envelope.status).toBe(DocumentStatus.PENDING);
});

test("[ADMIN][FATE][DELETE_RECIPIENT]: sequential signing advances to the next recipient", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  const document = await seedPendingDocument(owner, team.id, [
    "first@test.graffiti.test",
    "second@test.graffiti.test",
    "third@test.graffiti.test",
  ]);

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const [first, second, third] = ["first", "second", "third"].map((prefix) => {
    const recipient = document.recipients.find((r) => r.email === `${prefix}@test.graffiti.test`);

    if (!recipient) {
      throw new Error(`Recipient ${prefix} not seeded`);
    }

    return recipient;
  });

  await db
    .update(recipients)
    .set({
      signingOrder: 1,
      sendStatus: SendStatus.SENT,
    })
    .where(eq(recipients.id, first.id));

  await db
    .update(recipients)
    .set({
      signingOrder: 2,
      sendStatus: SendStatus.NOT_SENT,
      sentAt: null,
    })
    .where(eq(recipients.id, second.id));

  await db
    .update(recipients)
    .set({
      signingOrder: 3,
      sendStatus: SendStatus.NOT_SENT,
      sentAt: null,
    })
    .where(eq(recipients.id, third.id));

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callDeleteRecipient(page, { id: first.id });

  expect(res.ok).toBe(true);

  // The signing email job marks the next recipient as sent once it has run on the app server.
  await expect
    .poll(
      async () => {
        const updatedSecond = assertFound(await findRecipient(second.id), "recipient");

        return updatedSecond.sendStatus;
      },
      { timeout: 15_000 },
    )
    .toBe(SendStatus.SENT);

  const updatedThird = assertFound(await findRecipient(third.id), "recipient");

  expect(updatedThird.sendStatus).toBe(SendStatus.NOT_SENT);

  await expectDevInboxMessageCount(second.email, 1);
  await expectDevInboxMessageCount(third.email, 0);
});
