import { db } from "@db/client";
import { envelopes, recipients } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../../../fixtures/authentication";
import { callFate } from "../../../fixtures/fate";
import { expect, test } from "../../../fixtures/test";

// Sealing needs storage and a signing certificate. The rest of this mutation is covered in
// `apps/graffiti/src/server/fate/admin/documents/recipients.test.ts`.
test("[ADMIN][FATE][DELETE_RECIPIENT]: document is sealed when every remaining signer has already signed", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  const document = await seedPendingDocument(owner, team.id, [
    "signed@test.graffiti.test",
    "blocking@test.graffiti.test",
  ]);

  const findRecipientId = (email: string) =>
    assertFound(
      document.recipients.find((recipient) => recipient.email === email),
      "recipient",
    ).id;

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
      signedAt: new Date(),
    })
    .where(eq(recipients.id, findRecipientId("signed@test.graffiti.test")));

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const res = await callFate(page, {
    kind: "mutation",
    name: "adminRecipient.delete",
    input: {
      id: findRecipientId("blocking@test.graffiti.test"),
      reason: "Removed at the request of the sender",
    },
    select: ["id"],
  });

  expect(res.ok).toBe(true);

  await expect
    .poll(
      async () => {
        const envelope = await db.query.envelopes.findFirst({
          where: eq(envelopes.id, document.id),
        });

        return envelope?.status;
      },
      { timeout: 30_000 },
    )
    .toBe(DocumentStatus.COMPLETED);
});
