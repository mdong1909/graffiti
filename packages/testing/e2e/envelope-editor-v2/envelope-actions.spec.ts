import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { seedDraftDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { and, desc, eq, ne } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { findFileEditPath } from "../fixtures/file-paths";
import { clickDropdownMenuItem } from "../fixtures/generic";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test.describe("document editor", () => {
  test("duplicate document without recipients excludes recipients and fields", async ({ page }) => {
    const { user, team } = await seedUser();

    // Seed a draft document that has a recipient with a field.
    const document = await seedDraftDocument(user, team.id, ["signer@test.graffiti.test"], {
      key: `dup-exclude-recipients-${Date.now()}`,
    });

    await apiSignin({
      page,
      email: user.email,
      redirectPath: "/files",
    });

    await waitForHydration(page, "main h1");
    await page.getByRole("article").hover();
    await clickDropdownMenuItem(
      page,
      page.getByRole("article").getByRole("button", { name: /^More for/ }),
      "Duplicate",
    );
    await expect(page.getByRole("heading", { name: "Duplicate Document" })).toBeVisible();

    // Uncheck "Include Recipients" — this also disables and unchecks "Include Fields".
    await page.getByLabel("Include Recipients").click();
    await expect(page.getByLabel("Include Fields")).toBeDisabled();

    // Duplicate.
    const editPath = await findFileEditPath(document.id);

    await page
      .getByRole("dialog", { name: "Duplicate Document" })
      .getByRole("button", { name: "Duplicate", exact: true })
      .click();
    await expect(page).toHaveURL(
      ({ pathname }) => pathname.endsWith("/edit") && pathname !== editPath,
    );

    // The duplicate should have neither recipients nor fields.
    const duplicate = assertFound(
      await db.query.envelopes.findFirst({
        where: and(eq(envelopes.estateId, team.id), ne(envelopes.id, document.id)),
        orderBy: desc(envelopes.createdAt),
        with: { recipients: true, fields: true },
      }),
      "envelope",
    );

    expect(duplicate.recipients).toHaveLength(0);
    expect(duplicate.fields).toHaveLength(0);
  });
});
