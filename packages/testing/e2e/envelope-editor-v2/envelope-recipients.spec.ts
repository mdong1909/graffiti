import { DocumentSigningOrder, RecipientRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopes, recipients } from "@graffiti/db/schema";
import { assertFound } from "@graffiti/db/seed/utils";
import { nanoid } from "@graffiti/lib/universal/id";
import { and, asc, desc, eq } from "drizzle-orm";

import { waitForContentsAutosave } from "../fixtures/contents";
import {
  assertRecipientRole,
  clickAddMyselfButton,
  clickAddSignerButton,
  clickEnvelopeEditorStep,
  dragRecipientRowToGap,
  getEnvelopeEditorSettingsTrigger,
  getRecipientEmailInputs,
  getRecipientNameInputs,
  getRecipientRemoveButtons,
  getRecipientStepCards,
  openDocumentEnvelopeEditor,
  setRecipientEmail,
  setRecipientName,
  setRecipientRole,
  toggleAllowDictateSigners,
  toggleSigningOrder,
} from "../fixtures/envelope-editor";
import type { TEnvelopeEditorSurface } from "../fixtures/envelope-editor";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

type RecipientFlowResult = {
  externalId: string;
  expectedRecipientsBySigningOrder: Array<{
    email: string;
    name: string;
    role: RecipientRole;
    signingOrder: number;
  }>;
  removedRecipientEmail: string;
};

const TEST_RECIPIENT_VALUES = {
  secondRecipient: {
    email: "recipient-two@example.com",
    name: "Recipient Two",
  },
  thirdRecipient: {
    email: "recipient-three@example.com",
    name: "Recipient Three",
  },
};

const openSettingsDialog = async (root: Page) => {
  await getEnvelopeEditorSettingsTrigger(root).click();
  await expect(root.getByRole("heading", { name: "Document Settings" })).toBeVisible();
};

const updateExternalId = async (surface: TEnvelopeEditorSurface, externalId: string) => {
  await openSettingsDialog(surface.root);
  await surface.root.locator('input[name="externalId"]').fill(externalId);
  await surface.root.getByRole("button", { name: "Update" }).click();

  await expect(surface.root.getByRole("heading", { name: "Document Settings" })).toBeHidden();
};

const navigateToAddFieldsAndBack = async (root: Page) => {
  await clickEnvelopeEditorStep(root, "addFields");
  await expect(root.getByText("Selected Recipient")).toBeVisible();

  await clickEnvelopeEditorStep(root, "upload");
  await expect(root.getByRole("heading", { name: "Recipients" })).toBeVisible();
};

const runRecipientFlow = async (surface: TEnvelopeEditorSurface): Promise<RecipientFlowResult> => {
  const externalId = `e2e-recipients-${nanoid()}`;

  await updateExternalId(surface, externalId);

  await expect(surface.root.getByRole("button", { name: "Add Myself" })).toBeVisible();
  await clickAddMyselfButton(surface.root);

  const primaryRecipient = {
    email: surface.userEmail,
    name: surface.userName,
  };

  await expect(getRecipientEmailInputs(surface.root).nth(0)).toHaveValue(surface.userEmail);

  await clickAddSignerButton(surface.root);
  await clickAddSignerButton(surface.root);

  await setRecipientEmail(surface.root, 1, TEST_RECIPIENT_VALUES.secondRecipient.email);
  await setRecipientName(surface.root, 1, TEST_RECIPIENT_VALUES.secondRecipient.name);

  await setRecipientEmail(surface.root, 2, TEST_RECIPIENT_VALUES.thirdRecipient.email);
  await setRecipientName(surface.root, 2, TEST_RECIPIENT_VALUES.thirdRecipient.name);

  await setRecipientRole(surface.root, 1, "Needs to approve");
  await setRecipientRole(surface.root, 2, "Receives copy");

  // The role selects must reflect the change immediately, without requiring a
  // navigation or reload (regression: leaf controllers going stale after a
  // root-level signers array update).
  await assertRecipientRole(surface.root, 1, "Needs to approve");
  await assertRecipientRole(surface.root, 2, "Receives copy");

  await getRecipientRemoveButtons(surface.root).nth(2).click();
  await expect(getRecipientEmailInputs(surface.root)).toHaveCount(2);

  await toggleSigningOrder(surface.root, true);
  await expect(getRecipientStepCards(surface.root)).toHaveCount(2);

  // Let the debounced autosave from the edits above land before dragging —
  // the editor re-rendering mid-drag would cancel the drag.
  await waitForContentsAutosave(surface);

  // Drag the first recipient's row into the gap after the last group,
  // swapping the two.
  await dragRecipientRowToGap(surface.root, 0, 2);

  await toggleAllowDictateSigners(surface.root, true);

  await navigateToAddFieldsAndBack(surface.root);

  const [firstRecipient, secondRecipient] = [
    TEST_RECIPIENT_VALUES.secondRecipient,
    primaryRecipient,
  ];

  await expect(getRecipientEmailInputs(surface.root)).toHaveCount(2);
  await expect(getRecipientEmailInputs(surface.root).nth(0)).toHaveValue(firstRecipient.email);
  await expect(getRecipientEmailInputs(surface.root).nth(1)).toHaveValue(secondRecipient.email);

  await expect(getRecipientNameInputs(surface.root).nth(0)).toHaveValue(firstRecipient.name);
  await expect(getRecipientNameInputs(surface.root).nth(1)).toHaveValue(secondRecipient.name);

  await assertRecipientRole(surface.root, 0, "Needs to approve");
  await assertRecipientRole(surface.root, 1, "Needs to sign");

  await expect(surface.root.locator("#signingOrder")).toHaveAttribute("aria-checked", "true");
  await expect(surface.root.locator("#allowDictateNextSigner")).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(surface.root.getByText("Group 1", { exact: true })).toBeVisible();
  await expect(surface.root.getByText("Group 2", { exact: true })).toBeVisible();

  return {
    externalId,
    removedRecipientEmail: TEST_RECIPIENT_VALUES.thirdRecipient.email,
    expectedRecipientsBySigningOrder: [
      {
        email: firstRecipient.email,
        name: firstRecipient.name,
        role: RecipientRole.APPROVER,
        signingOrder: 1,
      },
      {
        email: secondRecipient.email,
        name: secondRecipient.name,
        role: RecipientRole.SIGNER,
        signingOrder: 2,
      },
    ],
  };
};

const assertRecipientsPersistedInDatabase = async ({
  surface,
  externalId,
  expectedRecipientsBySigningOrder,
  removedRecipientEmail,
}: {
  surface: TEnvelopeEditorSurface;
  externalId: string;
  expectedRecipientsBySigningOrder: RecipientFlowResult["expectedRecipientsBySigningOrder"];
  removedRecipientEmail: string;
}) => {
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: and(
        eq(envelopes.externalId, externalId),
        eq(envelopes.userId, surface.userId),
        eq(envelopes.teamId, surface.teamId),
        eq(envelopes.type, surface.envelopeType),
      ),
      orderBy: desc(envelopes.createdAt),
      with: {
        documentMeta: true,
        recipients: {
          orderBy: asc(recipients.signingOrder),
        },
      },
    }),
    "envelope",
  );

  expect(envelope.recipients).toHaveLength(expectedRecipientsBySigningOrder.length);
  expect(envelope.documentMeta.signingOrder).toBe(DocumentSigningOrder.SEQUENTIAL);
  expect(envelope.documentMeta.allowDictateNextSigner).toBe(true);

  expectedRecipientsBySigningOrder.forEach((expectedRecipient, index) => {
    const recipient = envelope.recipients[index];

    expect(recipient.email).toBe(expectedRecipient.email);
    expect(recipient.name).toBe(expectedRecipient.name);
    expect(recipient.role).toBe(expectedRecipient.role);
    expect(recipient.signingOrder).toBe(expectedRecipient.signingOrder);
  });

  expect(envelope.recipients.some((recipient) => recipient.email === removedRecipientEmail)).toBe(
    false,
  );
};

test.describe("document editor", () => {
  test("add myself, CRUD, roles, signing order and dictate signers", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    const result = await runRecipientFlow(surface);

    await assertRecipientsPersistedInDatabase({
      surface,
      ...result,
    });
  });
});
