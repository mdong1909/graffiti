import { FieldType } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { fields } from "../../../../db/schema/index";
import type { recipients } from "../../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { signField } from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

/** A sent document where each recipient has a signature and a text field. */
const seedDocument = async (
  recipientsCreateOptions: Array<Partial<typeof recipients.$inferInsert>>,
) => {
  const { user: owner, team } = await seedUser();
  const seeded = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
    recipients: recipientsCreateOptions.map(() => seedTestEmail()),
    recipientsCreateOptions: recipientsCreateOptions.map((options, index) => ({
      name: `Recipient ${index + 1}`,
      ...options,
    })),
    fields: [FieldType.SIGNATURE, FieldType.TEXT],
  });

  return recipientsCreateOptions.map((_options, index) => {
    const recipient = assertFound(
      seeded.recipients.find(({ name }) => name === `Recipient ${index + 1}`),
      "recipient",
    );
    const fieldId = (type: FieldType) =>
      assertFound(
        recipient.fields.find((field) => field.type === type),
        "field",
      ).id;

    return {
      token: recipient.token,
      textId: fieldId(FieldType.TEXT),
      signatureId: fieldId(FieldType.SIGNATURE),
    };
  });
};

const fillText = async (token: string, fieldId: string) =>
  await signField(token, fieldId, { type: FieldType.TEXT, value: "Acme Inc" });

const findField = async (id: string) =>
  await db.query.fields.findFirst({
    where: eq(fields.id, id),
    with: {
      signature: true,
    },
  });

const FILLED = { inserted: true, customText: "Acme Inc" };

describe("signEnvelopeField", () => {
  it("refuses a recipient whose deadline has passed", async () => {
    const hour = 60 * 60 * 1000;
    const [late, inTime] = await seedDocument([
      { expiresAt: new Date(Date.now() - hour) },
      { expiresAt: new Date(Date.now() + hour) },
    ]);
    const before = await findField(late.textId);

    await expect(fillText(late.token, late.textId)).rejects.toMatchObject({
      code: "RECIPIENT_EXPIRED",
    });
    expect(await findField(late.textId)).toEqual(before);

    await fillText(inTime.token, inTime.textId);
    expect(await findField(inTime.textId)).toMatchObject(FILLED);
  });

  it("refuses a field of someone else, whatever their step or document", async () => {
    const steps = [{ signingOrder: 1 }, { signingOrder: 1 }, { signingOrder: 2 }];
    const [signer, peer, later] = await seedDocument(steps);
    const [stranger] = await seedDocument(steps);

    for (const fieldId of [peer.textId, later.textId, stranger.textId]) {
      await expect(fillText(signer.token, fieldId)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      expect(await findField(fieldId)).toMatchObject({ inserted: false });
    }

    await fillText(signer.token, signer.textId);
    expect(await findField(signer.textId)).toMatchObject(FILLED);
  });
});
