import { DocumentSigningOrder, DocumentStatus } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopes, documentMetas } from "@graffiti/db/schema";
import { seedPendingDocumentWithFullFields } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq } from "drizzle-orm";
import {
  getCompleteButton,
  insertSigningFields,
  waitForSigningCanvas,
} from "../fixtures/envelope-signing";
import type { Page } from "../fixtures/test";
import { expect, test } from "../fixtures/test";

import { signSignaturePad } from "../fixtures/signature";

type SeededRecipient = Awaited<
  ReturnType<typeof seedPendingDocumentWithFullFields>
>["recipients"][number];

const completeSigning = async (page: Page, recipient: SeededRecipient) => {
  const signUrl = `/sign/${recipient.token}`;

  await page.goto(signUrl);
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

  await signSignaturePad(page);

  await insertSigningFields(page, await waitForSigningCanvas(page), recipient.fields);

  await getCompleteButton(page).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
  await page.waitForURL(`${signUrl}/complete`);
};

const expectWaiting = async (page: Page, token: string) => {
  await page.goto(`/sign/${token}`);
  await page.waitForURL(`/sign/${token}/waiting`);
};

test("[SIGNING_GROUPS]: group members sign in any order and gate the next step", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { user: signer1 } = await seedUser();
  const { user: signer2a } = await seedUser();
  const { user: signer2b } = await seedUser();
  const { user: signer3 } = await seedUser();

  const { recipients, document } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [signer1, signer2a, signer2b, signer3],
    recipientsCreateOptions: [
      { signingOrder: 1 },
      { signingOrder: 2 },
      { signingOrder: 2 },
      { signingOrder: 3 },
    ],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const [recipient1, recipient2a, recipient2b, recipient3] = recipients;

  // While step 1 is pending, both group members and step 3 are blocked.
  await expectWaiting(page, recipient2a.token);
  await expectWaiting(page, recipient2b.token);
  await expectWaiting(page, recipient3.token);

  await completeSigning(page, recipient1);

  // The group is now active; step 3 is still blocked.
  await expectWaiting(page, recipient3.token);

  // Sign with the SECOND group member first to prove any-order signing.
  await completeSigning(page, recipient2b);

  // One group member remains — step 3 stays blocked.
  await expectWaiting(page, recipient3.token);

  await completeSigning(page, recipient2a);

  // The whole group is done — step 3 unlocks and completes the document.
  await completeSigning(page, recipient3);

  await expect
    .poll(async () => {
      const envelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, document.id),
        }),
        "envelope",
      );

      return envelope.status;
    })
    .toBe(DocumentStatus.COMPLETED);
});
