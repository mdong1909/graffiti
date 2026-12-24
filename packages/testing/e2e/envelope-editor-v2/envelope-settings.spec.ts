import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { DocumentDistributionMethod } from "@graffiti/shared/records/enums.ts";
import type { Locator, Page } from "@playwright/test";
import { and, desc, eq } from "drizzle-orm";

import {
  getEnvelopeEditorSettingsTrigger,
  openDocumentEnvelopeEditor,
} from "../fixtures/envelope-editor";
import type { TEnvelopeEditorSurface } from "../fixtures/envelope-editor";
import { expect, test } from "../fixtures/test";

const TEST_SETTINGS_VALUES = {
  message: "E2E settings message",
  dateFormat: "DD/MM/YYYY",
  timezone: "Europe/London",
  distributionMethod: "None",
  accessAuth: "Require account",
};

const DB_EXPECTED_VALUES = {
  dateFormat: "dd/MM/yyyy",
  timezone: "Europe/London",
  distributionMethod: DocumentDistributionMethod.NONE,
  globalAccessAuth: ["ACCOUNT"],
};

const openSettingsDialog = async (root: Page) => {
  await getEnvelopeEditorSettingsTrigger(root).click();
  await expect(root.getByRole("heading", { name: "Document Settings" })).toBeVisible();
};

const clickSettingsDialogHeader = async (root: Page) => {
  await root.locator('[data-testid="envelope-editor-settings-dialog-header"]').click();
};

const getComboboxByLabel = (root: Page, label: string) =>
  root
    .locator(`label:has-text("${label}")`)
    .locator("xpath=..")
    .locator('[role="combobox"]')
    .first();

/** What a multi-select shows as chosen: pills beside its text input. */
const getChosenPills = (select: Locator) =>
  select.locator("xpath=ancestor::*[contains(@class, 'mantine-MultiSelect-pillsList')]");

const selectMultiSelectOption = async (
  root: Page,
  dataTestId: "documentAccessSelectValue" | "documentActionSelectValue",
  optionLabel: string,
) => {
  const select = root.locator(`[data-testid="${dataTestId}"]`);

  await select.press("ArrowDown");
  await root.getByRole("option", { name: optionLabel }).first().click();
  await clickSettingsDialogHeader(root);
};

const runSettingsFlow = async ({ root }: TEnvelopeEditorSurface) => {
  await openSettingsDialog(root);

  await getComboboxByLabel(root, "Date Format").click();
  await root.getByRole("option", { name: TEST_SETTINGS_VALUES.dateFormat, exact: true }).click();
  await clickSettingsDialogHeader(root);

  await getComboboxByLabel(root, "Time Zone").fill(TEST_SETTINGS_VALUES.timezone);
  await root.getByRole("option", { name: TEST_SETTINGS_VALUES.timezone }).click();
  await clickSettingsDialogHeader(root);

  // The message can only be written while the document goes out by email.
  await root.getByRole("button", { name: "Message" }).click();
  await root.locator('textarea[name="meta.message"]').fill(TEST_SETTINGS_VALUES.message);

  await root.getByRole("button", { name: "General" }).click();

  await root.locator('[data-testid="documentDistributionMethodSelectValue"]').click();
  await root.getByRole("option", { name: TEST_SETTINGS_VALUES.distributionMethod }).click();
  await clickSettingsDialogHeader(root);

  await root.getByRole("button", { name: "Message" }).click();
  await expect(root.locator('textarea[name="meta.message"]')).toBeDisabled();
  await expect(root.getByText(/Email distribution needs to be enabled/)).toBeVisible();

  await root.getByRole("button", { name: "Security" }).click();
  await selectMultiSelectOption(root, "documentAccessSelectValue", TEST_SETTINGS_VALUES.accessAuth);

  await clickSettingsDialogHeader(root);

  await root.getByRole("button", { name: "Update" }).click();

  await expect(root.getByRole("heading", { name: "Document Settings" })).toBeHidden();

  await openSettingsDialog(root);

  await expect(getComboboxByLabel(root, "Date Format")).toHaveValue(
    TEST_SETTINGS_VALUES.dateFormat,
  );
  await expect(getComboboxByLabel(root, "Time Zone")).toHaveValue(TEST_SETTINGS_VALUES.timezone);
  await expect(root.locator('[data-testid="documentDistributionMethodSelectValue"]')).toHaveValue(
    TEST_SETTINGS_VALUES.distributionMethod,
  );
  await root.getByRole("button", { name: "Message" }).click();
  await expect(root.locator('textarea[name="meta.message"]')).toHaveValue(
    TEST_SETTINGS_VALUES.message,
  );

  await root.getByRole("button", { name: "Security" }).click();
  await expect(
    getChosenPills(root.locator('[data-testid="documentAccessSelectValue"]')),
  ).toContainText(TEST_SETTINGS_VALUES.accessAuth);

  await root.getByRole("button", { name: "Update" }).click();

  await expect(root.getByRole("heading", { name: "Document Settings" })).toBeHidden();
};

const assertEnvelopeSettingsPersistedInDatabase = async ({
  surface,
}: {
  surface: TEnvelopeEditorSurface;
}) => {
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: and(
        eq(envelopes.id, surface.envelopeId),
        eq(envelopes.userId, surface.userId),
        eq(envelopes.teamId, surface.teamId),
        eq(envelopes.type, surface.envelopeType),
      ),
      orderBy: desc(envelopes.createdAt),
      with: {
        documentMeta: true,
      },
    }),
    "envelope",
  );

  expect(envelope.documentMeta.dateFormat).toBe(DB_EXPECTED_VALUES.dateFormat);
  expect(envelope.documentMeta.timezone).toBe(DB_EXPECTED_VALUES.timezone);
  expect(envelope.documentMeta.distributionMethod).toBe(DB_EXPECTED_VALUES.distributionMethod);
  expect(envelope.documentMeta.message).toBe(TEST_SETTINGS_VALUES.message);

  const authOptions = parseAuthOptions(envelope.authOptions);

  expect(authOptions.globalAccessAuth ?? []).toEqual(DB_EXPECTED_VALUES.globalAccessAuth);
};

const parseAuthOptions = (authOptions: unknown): { globalAccessAuth: Array<string> } => {
  if (!isRecord(authOptions)) {
    return {
      globalAccessAuth: [],
    };
  }

  return {
    globalAccessAuth: Array.isArray(authOptions.globalAccessAuth)
      ? authOptions.globalAccessAuth.filter((entry): entry is string => typeof entry === "string")
      : [],
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

test.describe("document editor", () => {
  test("update and persist settings", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);

    await runSettingsFlow(surface);

    await assertEnvelopeSettingsPersistedInDatabase({
      surface,
    });
  });
});
