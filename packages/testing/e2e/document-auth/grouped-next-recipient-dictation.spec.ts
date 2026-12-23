import { db } from "@db/client";
import {
  recipients as recipientsTable,
  envelopes,
  documentMetas,
  fields as fieldsTable,
} from "@db/schema/index";
import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import {
  DocumentSigningOrder,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { openSigningPage } from "../fixtures/envelope-signing";
import { expect, test } from "../fixtures/test";

/**
 * A recipient sharing a signing step with an unsigned peer cannot dictate the next signer: the flow does not advance
 * until the whole step completes, so the server ignores any dictated identity and the signing page must not offer it.
 */
test("[NEXT_RECIPIENT_DICTATION]: viewer with an unsigned group peer is not offered dictation", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { user: viewer } = await seedUser();
  const { user: peerSigner } = await seedUser();
  const { user: lastSigner } = await seedUser();

  const { recipients, document } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [viewer, peerSigner, lastSigner],
    recipientsCreateOptions: [
      // The viewer shares step 1 with an unsigned peer, and step 2 holds one recipient, so dictation looks available.
      { signingOrder: 1, role: RecipientRole.VIEWER },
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

  const viewerRecipient = recipients[0];
  const lastRecipient = recipients[2];

  // A viewer has no fields.
  await db.delete(fieldsTable).where(eq(fieldsTable.recipientId, viewerRecipient.id));

  const signUrl = `/sign/${viewerRecipient.token}`;

  await openSigningPage(page, signUrl);
  await expect(page.getByRole("heading", { name: "View Document" })).toBeVisible();

  await page.getByRole("button", { name: "Mark as viewed" }).first().click();

  const dialog = page.getByRole("dialog");

  await expect(dialog).toBeVisible();

  // The unsigned peer blocks advancement, so dictation must not be offered.
  await expect(dialog.getByText("Next Recipient Name")).not.toBeVisible();

  await dialog.getByRole("button", { name: "Mark as Viewed" }).click();
  await page.waitForURL(`${signUrl}/complete`);

  // The viewer completed; nobody was renamed and the flow did not advance
  // past the unsigned peer.
  await expect
    .poll(async () => {
      const viewerAfter = assertFound(
        await db.query.recipients.findFirst({
          where: eq(recipientsTable.id, viewerRecipient.id),
        }),
        "recipient",
      );

      return viewerAfter.signingStatus;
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
