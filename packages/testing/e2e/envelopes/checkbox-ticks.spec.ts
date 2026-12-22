import { db } from "@db/client";
import { fields as fieldsTable, recipients as recipientsTable } from "@db/schema/index";
import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { FieldType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import {
  expectFieldsInDatabase,
  getCompleteButton,
  openSigningPage,
} from "../fixtures/envelope-signing";
import { clickKonvaFieldOption, isKonvaNodeVisibleForPage } from "../fixtures/konva";
import { expect, test } from "../fixtures/test";
import type { Page, Route } from "../fixtures/test";

test.describe("Checkbox ticks on a slow connection", () => {
  test("a second tick made while the first is being saved is kept", async ({ page }) => {
    const { token, fieldId } = await seedCheckboxDocument();
    const saves = await holdFieldSaves(page);

    await openSigningPage(page, `/sign/${token}`);

    await tick(page, fieldId, 0);
    await tick(page, fieldId, 1);
    await tick(page, fieldId, 2);
    await tick(page, fieldId, 1);
    saves.release();

    await expectFieldsInDatabase([{ fieldId, inserted: true, customText: "[0,2]" }]);
    await expect.poll(async () => await isTickShown(page, 2)).toBe(true);
    expect(await isTickShown(page, 1)).toBe(false);
  });

  test("completing waits for a tick that is still being saved", async ({ page }) => {
    const { token, fieldId, recipientId } = await seedCheckboxDocument();

    await openSigningPage(page, `/sign/${token}`);

    await tick(page, fieldId, 0);
    await expect.poll(async () => await isTickShown(page, 0)).toBe(true);

    const saves = await holdFieldSaves(page);

    await tick(page, fieldId, 1);
    await completeQuickly(page);

    // Long enough for a completion that didn't wait to have been stored.
    await page.waitForTimeout(1500);
    expect(await getSigningStatus(recipientId)).toBe(SigningStatus.NOT_SIGNED);

    saves.release();

    await page.waitForURL(`/sign/${token}/complete`);
    expect(await getSigningStatus(recipientId)).toBe(SigningStatus.SIGNED);
    await expectFieldsInDatabase([{ fieldId, inserted: true, customText: "[0,1]" }]);
  });

  test("a tick that could not be saved stops the completion that was waiting for it", async ({
    page,
  }) => {
    const { token, fieldId, recipientId } = await seedCheckboxDocument();

    await openSigningPage(page, `/sign/${token}`);

    const saves = await holdFieldSaves(page, "abort");

    await tick(page, fieldId, 0);
    await completeQuickly(page);
    saves.release();

    await expect(page.getByText("Some of what you filled in wasn't saved")).toBeVisible();
    expect(await getSigningStatus(recipientId)).toBe(SigningStatus.NOT_SIGNED);
  });
});

const seedCheckboxDocument = async () => {
  const { user: owner, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner,
    teamId: team.id,
    recipients: [seedTestEmail()],
    fields: [FieldType.CHECKBOX],
  });

  const [recipient] = recipients;
  const [field] = recipient.fields;

  await db
    .update(fieldsTable)
    .set({
      positionX: "10",
      positionY: "10",
      width: "40",
      height: "20",
      customText: "",
      fieldMeta: {
        type: "checkbox",
        direction: "vertical",
        values: ["A", "B", "C"].map((value, index) => ({ id: index + 1, value, checked: false })),
      },
    })
    .where(eq(fieldsTable.id, field.id));

  return {
    token: recipient.token,
    recipientId: recipient.id,
    fieldId: field.id,
  };
};

const tick = async (page: Page, fieldId: string, index: number) => {
  await clickKonvaFieldOption(page, 1, fieldId, { type: "checkbox", index });
};

const isTickShown = async (page: Page, index: number) =>
  await isKonvaNodeVisibleForPage(page, 1, `#checkbox-checkmark-${index}`);

const completeQuickly = async (page: Page) => {
  await getCompleteButton(page).click();
  await page.getByRole("button", { name: "Sign", exact: true }).click();
};

/**
 * Holds every field save until `release`, like a connection that has stalled, then lets them through or drops them.
 */
const holdFieldSaves = async (page: Page, onRelease: "continue" | "abort" = "continue") => {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();

  await page.route("**/api/sign/*/field", async (route: Route) => {
    await released;
    await route[onRelease]();
  });

  return { release };
};

const getSigningStatus = async (recipientId: number) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipientsTable.id, recipientId),
    columns: {
      signingStatus: true,
    },
  });

  return recipient?.signingStatus;
};
