import { db } from "@db/client";
import { documentDatas, envelopeItems } from "@db/schema/index";
import {
  seedBlankDocument,
  seedCompletedDocument,
  seedPendingDocumentWithFullFields,
} from "@db/seed/documents";
import { seedFileCopy } from "@db/seed/files";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { nanoid, prefixedId } from "@graffiti/shared/id.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { getAppUrl } from "../fixtures/app-url";
import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

export const PDF_PAGE_SELECTOR = "img[data-page-number]";

async function addSecondEnvelopeItem(envelopeId: string) {
  const firstItem = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
      orderBy: (table, { asc }) => asc(table.order),
      with: {
        documentData: true,
      },
    }),
    "envelope item",
  );

  const [newDocumentData] = await db
    .insert(documentDatas)
    .values({
      data: firstItem.documentData.data,
      initialData: firstItem.documentData.initialData,
    })
    .returning();

  await db.insert(envelopeItems).values({
    id: prefixedId("envelope_item"),
    title: `${firstItem.title} - Page 2`,
    documentDataId: assertFound(newDocumentData, "document data").id,
    order: 2,
    fileId: await seedFileCopy(firstItem.fileId),
    envelopeId,
  });
}

test.describe("PDF Viewer Rendering", () => {
  test.describe("Authenticated Pages", () => {
    test("should render PDF on all authenticated pages", async ({ page }) => {
      const { user, team } = await seedUser();

      const document = await seedBlankDocument(user, team.id);
      await addSecondEnvelopeItem(document.id);

      await apiSignin({
        page,
        email: user.email,
        redirectPath: `/esignature/${document.id}`,
      });

      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
      await page.getByRole("button", { name: /Page 2/ }).click();
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });

      await page.goto(`/esignature/${document.id}/edit?step=addFields`);
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
      await page.getByRole("button", { name: /Page 2/ }).click();
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
    });
  });

  test.describe("Recipient Signing", () => {
    test("should render PDF on signing page", async ({ page }) => {
      const { user, team } = await seedUser();

      const { document, recipients } = await seedPendingDocumentWithFullFields({
        owner: user,
        teamId: team.id,
        recipients: ["signer@test.graffiti.test"],
        fields: [FieldType.SIGNATURE],
      });
      await addSecondEnvelopeItem(document.id);

      await page.goto(`/sign/${recipients[0].token}`);
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
      await page.getByRole("button", { name: /Page 2/ }).click();
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
    });
  });

  test.describe("Share Page", () => {
    test("should render PDF on share page", async ({ page }) => {
      const { user, team } = await seedUser();

      const qrToken = prefixedId("qr");

      const document = await seedCompletedDocument(user, team.id, ["share@test.graffiti.test"], {
        createDocumentOptions: { qrToken },
      });
      await addSecondEnvelopeItem(document.id);

      await page.goto(`${getAppUrl()}/share/${qrToken}`);
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });

      await page.getByRole("button", { name: /Page 2/ }).click();
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
    });

    test("should not return 500 for invalid QR share token", async ({ page }) => {
      const response = await page.request.get("/share/qr_invalid_token_for_regression_check", {
        maxRedirects: 0,
      });

      expect(response.status()).toBe(302);
      expect(response.headers().location).toBe("/");
    });

    test("sends a visitor with a non-QR share slug to the app home", async ({ page }) => {
      const response = await page.request.get(`/share/${nanoid()}`, {
        maxRedirects: 0,
      });

      expect(response.status()).toBe(302);
      expect(response.headers().location).toBe("/");
    });

    test("serves the share card to a crawler without redirecting", async ({ page }) => {
      const slug = nanoid();

      const response = await page.request.get(`/share/${slug}`, {
        maxRedirects: 0,
        headers: {
          "User-Agent": "Twitterbot/1.0",
        },
      });

      expect(response.status()).toBe(200);

      const html = await response.text();

      expect(html).toContain(`/share/${slug}/opengraph`);
      expect(html).not.toContain("@documenso");
    });
  });
});
