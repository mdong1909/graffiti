import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { recipients } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { eq } from "drizzle-orm";

import {
  apiDistributeEnvelopeRaw,
  apiReadUpload,
  apiSignInAs,
  apiTeamId,
} from "../fixtures/api-seeds";
import { apiSignin } from "../fixtures/authentication";
import { openDocument } from "../fixtures/documents";
import { clickDropdownMenuItem } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";

const examplePdf = fs.readFileSync(
  path.join(import.meta.dirname, "../../../../assets/example.pdf"),
);

test.describe.configure({ mode: "parallel" });

test("[ENVELOPE_EXPIRATION]: sending document sets expiresAt on recipients", async ({
  request,
}) => {
  const { user, team } = await seedUser();

  const api = await apiSignInAs(user, team);

  const createPayload: TCreateEnvelopePayload = {
    title: "[TEST] Expiration Send Test",
    recipients: [
      {
        email: "signer-expiry@test.graffiti.test",
        name: "Signer Expiry",
        role: RecipientRole.SIGNER,
        fields: [
          {
            type: "SIGNATURE",
            page: 1,
            positionX: 10,
            positionY: 10,
            width: 10,
            height: 5,
            fieldMeta: { type: "signature" },
          },
        ],
      },
    ],
  };

  const formData = new FormData();

  formData.append("teamId", String(apiTeamId(api)));
  formData.append("payload", JSON.stringify(createPayload));
  formData.append("file", new File([examplePdf], "example.pdf", { type: "application/pdf" }));

  const createRes = await api.post("/api/files/envelope/create", {
    multipart: formData,
  });

  expect(createRes.ok()).toBeTruthy();

  const { id: envelopeId } = await apiReadUpload<{ id: string }>(createRes, "envelope create");

  const distributeRes = await apiDistributeEnvelopeRaw(api, envelopeId);

  expect(distributeRes.ok, JSON.stringify(distributeRes)).toBeTruthy();

  // Check that recipients now have expiresAt set.
  const dbRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
  });

  expect(dbRecipients.length).toBe(1);
  expect(dbRecipients[0].expiresAt).not.toBeNull();

  // Every contract gives 30 days to sign.
  const daysToSign = (dbRecipients[0].expiresAt!.getTime() - Date.now()) / (1000 * 60 * 60 * 24);

  expect(daysToSign).toBeGreaterThan(29);
  expect(daysToSign).toBeLessThanOrEqual(30);
});

test("[ENVELOPE_EXPIRATION]: resending refreshes expiresAt", async ({ page }) => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ["resend-target@test.graffiti.test"]);

  const recipient = document.recipients[0];

  // Set an initial expiresAt that's 1 day from now.
  const initialExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await db
    .update(recipients)
    .set({
      expiresAt: initialExpiresAt,
    })
    .where(eq(recipients.id, recipient.id));

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/esignature?status=PENDING",
  });

  await clickDropdownMenuItem(page, await openDocument(page, "Pending"), "Resend");

  // Select the recipient and send.
  await page
    .getByRole("dialog", { name: "Resend Document" })
    .getByLabel("test.graffiti.test")
    .first()
    .click();
  await page.getByRole("button", { name: "Send reminder" }).click();

  await expect(page.getByText("Document resent", { exact: true })).toBeVisible({
    timeout: 10_000,
  });

  // Verify expiresAt was refreshed.
  await expect(async () => {
    const updatedRecipient = assertFound(
      await db.query.recipients.findFirst({
        where: eq(recipients.id, recipient.id),
      }),
      "recipient",
    );

    expect(updatedRecipient.expiresAt).not.toBeNull();
    expect(updatedRecipient.expiresAt!.getTime()).toBeGreaterThan(initialExpiresAt.getTime());
  }).toPass({ timeout: 10_000 });
});
