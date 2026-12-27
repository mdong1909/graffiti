import { DocumentStatus, FieldType } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { getEnvelopeForRecipientSigning } from "./get-envelope-for-recipient-signing.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

/** Two documents from one sender, each sent to two people with a signature field each. */
const seedTwoDocuments = async () => {
  const { user: owner, team } = await seedUser();

  const seedDocument = async () =>
    await seedPendingDocumentWithFullFields({
      owner,
      estateId: team.id,
      recipients: [seedTestEmail(), seedTestEmail()],
      fields: [FieldType.SIGNATURE],
    });

  return [await seedDocument(), await seedDocument()];
};

describe("getEnvelopeForRecipientSigning", () => {
  it("opens only the token's own envelope, as its own recipient", async () => {
    for (const { document, recipients } of await seedTwoDocuments()) {
      for (const { id, token, fields } of recipients) {
        const { envelope, recipient } = await getEnvelopeForRecipientSigning({ token });

        expect(envelope.id).toBe(document.id);
        expect(new Set(envelope.recipients.map((other) => other.id))).toEqual(
          new Set(recipients.map((other) => other.id)),
        );
        expect(recipient.id).toBe(id);
        expect(recipient.fields.map((field) => field.id)).toEqual(fields.map((field) => field.id));
      }
    }
  });

  it("opens nothing for a token nobody has, or while the token's envelope is a draft", async () => {
    const [{ document, recipients }] = await seedTwoDocuments();

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.DRAFT,
      })
      .where(eq(envelopes.id, document.id));

    for (const token of ["not-a-recipient-token", recipients[0].token]) {
      await expect(getEnvelopeForRecipientSigning({ token })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    }
  });
});
