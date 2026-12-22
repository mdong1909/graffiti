import { DocumentSigningOrder, RecipientRole, SigningStatus } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import {
  recipients as recipientsTable,
  envelopes,
  documentMetas,
  fields as fieldsTable,
} from "@graffiti/db/schema";
import { seedPendingDocumentWithFullFields } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq } from "drizzle-orm";

import { getCompleteButton, openSigningPage } from "../fixtures/envelope-signing";
import { expect, test } from "../fixtures/test";

/**
 * An assistant sharing a signing step with an unsigned peer cannot dictate
 * the next signer: the flow does not advance until the whole step completes,
 * so the server ignores any dictated identity. The signing page must
 * therefore not OFFER dictation in that state — historically it did, because
 * the assistant's recipient list excludes their own group peers, and the
 * client derived dictation eligibility from that truncated list while the
 * server decided from the full one.
 */
test("[NEXT_RECIPIENT_DICTATION]: assistant with an unsigned group peer is not offered dictation", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { user: assistant } = await seedUser();
  const { user: peerSigner } = await seedUser();
  const { user: lastSigner } = await seedUser();

  const { recipients, document } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [assistant, peerSigner, lastSigner],
    recipientsCreateOptions: [
      // The assistant shares step 1 with an unsigned peer; step 2 holds a
      // single recipient — the exact shape where dictation looks available
      // from the assistant's truncated recipient list.
      { signingOrder: 1, role: RecipientRole.ASSISTANT },
      { signingOrder: 1, role: RecipientRole.SIGNER },
      { signingOrder: 2, role: RecipientRole.SIGNER },
    ],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
      allowDictateNextSigner: true,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const assistantRecipient = recipients[0];
  const lastRecipient = recipients[2];

  // An assistant only fills in fields for later recipients.
  await db.delete(fieldsTable).where(eq(fieldsTable.recipientId, assistantRecipient.id));

  const signUrl = `/sign/${assistantRecipient.token}`;

  await openSigningPage(page, signUrl);
  await expect(page.getByRole("heading", { name: "Assist Document" })).toBeVisible();

  await getCompleteButton(page).click();

  const dialog = page.getByRole("dialog");

  await expect(dialog).toBeVisible();

  // The unsigned peer blocks advancement, so dictation must not be offered.
  await expect(dialog.getByText("Next Recipient Name")).not.toBeVisible();

  await dialog.getByRole("button", { name: "Complete" }).click();
  await page.waitForURL(`${signUrl}/complete`);

  // The assistant completed; nobody was renamed and the flow did not advance
  // past the unsigned peer.
  await expect
    .poll(async () => {
      const assistantAfter = assertFound(
        await db.query.recipients.findFirst({
          where: eq(recipientsTable.id, assistantRecipient.id),
        }),
        "recipient",
      );

      return assistantAfter.signingStatus;
    })
    .toBe(SigningStatus.SIGNED);

  const lastAfter = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipientsTable.id, lastRecipient.id),
    }),
    "recipient",
  );

  expect(lastAfter.name).toBe(lastRecipient.name);
  expect(lastAfter.email).toBe(lastRecipient.email);

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
    }),
    "envelope",
  );

  expect(envelope.status).toBe("PENDING");
});
