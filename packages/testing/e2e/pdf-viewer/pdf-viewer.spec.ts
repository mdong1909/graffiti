import {
  seedBlankDocument,
  seedCompletedDocument,
  seedPendingDocumentWithFullFields,
} from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { nanoid, prefixedId } from "@graffiti/shared/id.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";

import { getAppUrl } from "../fixtures/app-url";
import { apiSignin } from "../fixtures/authentication";
import { findFileEditPath, findFilePath } from "../fixtures/file-paths";
import { expect, test } from "../fixtures/test";

export const PDF_PAGE_SELECTOR = "img[data-page-number]";

test.describe("PDF Viewer Rendering", () => {
  test.describe("Authenticated Pages", () => {
    test("should render PDF on all authenticated pages", async ({ page }) => {
      const { user, team } = await seedUser();

      const document = await seedBlankDocument(user, team.id);

      await apiSignin({
        page,
        email: user.email,
        redirectPath: await findFilePath(document.id),
      });

      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });

      await page.goto(`${await findFileEditPath(document.id)}?step=addFields`);
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
    });
  });

  test.describe("Recipient Signing", () => {
    test("should render PDF on signing page", async ({ page }) => {
      const { user, team } = await seedUser();

      const { recipients } = await seedPendingDocumentWithFullFields({
        owner: user,
        teamId: team.id,
        recipients: ["signer@test.graffiti.test"],
        fields: [FieldType.SIGNATURE],
      });

      await page.goto(`/sign/${recipients[0].token}`);
      await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
    });
  });

  test.describe("Share Page", () => {
    test("should render PDF on share page", async ({ page }) => {
      const { user, team } = await seedUser();

      const qrToken = prefixedId("qr");

      await seedCompletedDocument(user, team.id, ["share@test.graffiti.test"], {
        createDocumentOptions: { qrToken },
      });

      await page.goto(`${getAppUrl()}/share/${qrToken}`);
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
  });
});
