import { db } from "@graffiti/db/node";
import { envelopes, recipients as recipientsTable } from "@graffiti/db/schema";
import { asc, eq } from "drizzle-orm";
import { expect, test } from "../../fixtures/test";
import type { APIRequestContext } from "../../fixtures/test";

import { apiCreateRecipientsRaw, apiSeedDraftDocument } from "../../fixtures/api-seeds";

/**
 * AES/QES envelopes cannot contain signing groups: two recipients sharing a
 * step sign in parallel, which breaks the per-recipient /ByteRange invariant
 * TSP signatures depend on. That rule previously lived only in the editor's
 * form schema, so the API would happily create the forbidden state.
 *
 * The signature level is seeded directly because `resolveSignatureLevel`
 * coerces AES/QES down to SES on a non-CSC instance, so it cannot be requested
 * through the API here.
 */

const createRecipients = async (
  api: APIRequestContext,
  envelopeId: string,
  recipients: Array<{ signingOrder?: number }>,
) =>
  await apiCreateRecipientsRaw(
    api,
    envelopeId,
    recipients.map((recipient, index) => ({
      email: `tsp-grouping-${Date.now()}-${index}@test.graffiti.test`,
      name: `TSP Recipient ${index}`,
      role: "SIGNER",
      ...recipient,
    })),
  );

const seedEnvelopeAtSignatureLevel = async (signatureLevel: string) => {
  const { envelope, api } = await apiSeedDraftDocument({
    title: `[TEST] ${signatureLevel} grouping`,
  });

  await db.update(envelopes).set({ signatureLevel }).where(eq(envelopes.id, envelope.id));

  return { envelopeId: envelope.id, api };
};

test("[TSP_GROUPING]: rejects two recipients sharing a signing order on an AES envelope", async () => {
  const { envelopeId, api } = await seedEnvelopeAtSignatureLevel("AES");

  const response = await createRecipients(api, envelopeId, [
    { signingOrder: 1 },
    { signingOrder: 1 },
  ]);

  expect(response.ok).toBe(false);

  const recipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, envelopeId),
  });

  expect(recipients).toHaveLength(0);
});

test("[TSP_GROUPING]: rejects a second recipient joining an existing step on an AES envelope", async () => {
  const { envelopeId, api } = await seedEnvelopeAtSignatureLevel("AES");

  const first = await createRecipients(api, envelopeId, [{ signingOrder: 1 }]);

  expect(first.ok, JSON.stringify(first)).toBeTruthy();

  // The payload alone looks fine — only the resulting set reveals the group.
  const second = await createRecipients(api, envelopeId, [{ signingOrder: 1 }]);

  expect(second.ok).toBe(false);

  const recipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, envelopeId),
  });

  expect(recipients).toHaveLength(1);
});

test("[TSP_GROUPING]: numbers recipients created without a signing order on a QES envelope", async () => {
  const { envelopeId, api } = await seedEnvelopeAtSignatureLevel("QES");

  const response = await createRecipients(api, envelopeId, [{}, { signingOrder: 3 }, {}]);

  expect(response.ok, JSON.stringify(response)).toBeTruthy();

  const recipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, envelopeId),
    orderBy: asc(recipientsTable.id),
  });

  expect(recipients.map((recipient) => recipient.signingOrder)).toEqual([4, 3, 5]);

  const second = await createRecipients(api, envelopeId, [{}]);

  expect(second.ok, JSON.stringify(second)).toBeTruthy();

  const recipientsAfter = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, envelopeId),
    orderBy: asc(recipientsTable.id),
  });

  expect(recipientsAfter.map((recipient) => recipient.signingOrder)).toEqual([4, 3, 5, 6]);
});

test("[TSP_GROUPING]: accepts distinct signing orders on an AES envelope", async () => {
  const { envelopeId, api } = await seedEnvelopeAtSignatureLevel("AES");

  const response = await createRecipients(api, envelopeId, [
    { signingOrder: 1 },
    { signingOrder: 2 },
  ]);

  expect(response.ok, JSON.stringify(response)).toBeTruthy();

  const recipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, envelopeId),
  });

  expect(recipients).toHaveLength(2);
});

test("[TSP_GROUPING]: still allows signing groups on an SES envelope", async () => {
  const { envelopeId, api } = await seedEnvelopeAtSignatureLevel("SES");

  const response = await createRecipients(api, envelopeId, [
    { signingOrder: 1 },
    { signingOrder: 1 },
  ]);

  expect(response.ok, JSON.stringify(response)).toBeTruthy();

  const recipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, envelopeId),
  });

  expect(recipients.map((recipient) => recipient.signingOrder)).toEqual([1, 1]);
});
