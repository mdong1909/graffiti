import { db } from "@db/client";
import { envelopeItems, recipients } from "@db/schema/index";
import { seedCompletedDocument, seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

// A vendor's browser sends no cookie, and Void answers a request with one more strictly.
test.use({ storageState: { cookies: [], origins: [] } });

/** Opens a file from the page. `force-cache` takes any copy the browser kept, as its Back button does. */
const openFile = async (page: Page, url: string, cache: RequestCache) =>
  await page.evaluate(
    async (request) => (await fetch(request.url, { cache: request.cache })).status,
    { url, cache },
  );

const findItem = async (envelopeId: string) =>
  assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
    }),
    "envelope item",
  );

test("[PRIVATE_FILES]: a member's file does not open again for the next person after a sign-out", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const document = await seedCompletedDocument(user, team.id, [seedTestEmail()]);
  const item = await findItem(document.id);
  const url = `/api/files/envelope/${document.id}/envelopeItem/${item.id}`;

  await apiSignin({ page, email: user.email, redirectPath: "/settings/profile" });
  expect(await openFile(page, url, "default")).toBe(200);

  await apiSignout({ page });

  expect(await openFile(page, url, "default")).toBe(401);
  expect(await openFile(page, url, "force-cache")).toBe(401);
});

test("[PRIVATE_FILES]: a browser that opened a signing link keeps nothing once the link is replaced", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [seedTestEmail()],
    fields: [FieldType.SIGNATURE],
  });
  const item = await findItem(document.id);
  const [{ id, token }] = signers;
  const files = [
    `/api/files/token/${token}/envelopeItem/${item.id}`,
    `/api/files/token/${token}/envelope/${document.id}/envelopeItem/${item.id}/dataId/${item.documentDataId}/current/item.pdf`,
  ];

  const signingPage = await page.goto(`/sign/${token}`);

  expect(signingPage?.headers()["cache-control"]).toBe("private, no-store");
  await expect(page.getByRole("heading", { name: document.title })).toBeVisible();

  for (const url of files) {
    expect(await openFile(page, url, "default"), url).toBe(200);
  }

  await page.goto("/signin");

  // What replacing a signer does to their link.
  await db
    .update(recipients)
    .set({
      token: nanoid(),
    })
    .where(eq(recipients.id, id));

  for (const url of files) {
    expect(await openFile(page, url, "default"), url).toBe(404);
    expect(await openFile(page, url, "force-cache"), url).toBe(404);
  }

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Document not found" })).toBeVisible();
});
