import { seedBlankDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

import { apiSignin } from "./authentication";
import { findFileEditPath } from "./file-paths";
import { waitForEditorAutosave } from "./page-canvas";

export type TEnvelopeEditorSurface = {
  root: Page;
  envelopeId: string;
  userId: number;
  userEmail: string;
  userName: string;
  estateId: number;
};

export const openDocumentEnvelopeEditor = async (page: Page): Promise<TEnvelopeEditorSurface> => {
  const { user, team } = await seedUser();

  const document = await seedBlankDocument(user, team.id);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: await findFileEditPath(document.id),
  });

  return {
    root: page,
    envelopeId: document.id,
    userId: user.id,
    userEmail: user.email,
    userName: user.name ?? "",
    estateId: team.id,
  };
};

export const getRecipientEmailInputs = (root: Page) =>
  root.locator('[data-testid="signer-email-input"]');

export const getRecipientNameInputs = (root: Page) =>
  root.locator('input[placeholder^="Recipient "]');

const getRecipientRows = (root: Page) =>
  root.locator('[data-testid="signer-email-input"]').locator("xpath=ancestor::fieldset[1]");

export const getRecipientRemoveButtons = (root: Page) =>
  root.locator('[data-testid="remove-signer-button"]');

const getManageSignersDialog = (root: Page) => root.getByRole("dialog", { name: "Manage signers" });

const getSignerMenuButton = (root: Page) => root.getByRole("button", { name: /^Fields for / });

/** With nobody to fill anything in yet, the button for who the fields are for opens the dialog itself. */
export const openManageSigners = async (root: Page) => {
  const menuButton = getSignerMenuButton(root);
  const emptyButton = root.getByRole("button", { name: "Add who signs" });

  await expect(menuButton.or(emptyButton)).toBeEnabled();

  if (await emptyButton.isVisible()) {
    await emptyButton.click();
  } else {
    await menuButton.click();
    await root.getByRole("menuitem", { name: "Manage signers" }).click();
  }

  await expect(getManageSignersDialog(root)).toBeVisible();
};

/** Closing saves, and the signers can't be opened again until that's done. */
export const closeManageSigners = async (root: Page) => {
  await getManageSignersDialog(root).getByRole("button", { name: "Done" }).click();
  await expect(getManageSignersDialog(root)).toBeHidden();
  await expect(
    getSignerMenuButton(root).or(root.getByRole("button", { name: "Add who signs" })),
  ).toBeEnabled({ timeout: 15_000 });
};

/** The quickest way to a document that can have fields. */
export const addMyselfAsSigner = async (root: Page) => {
  await openManageSigners(root);
  await clickAddMyselfButton(root);
  await closeManageSigners(root);
};

/** Opens the editor again on what was saved. */
export const reloadEditor = async (surface: TEnvelopeEditorSurface) => {
  await waitForEditorAutosave(surface);
  await surface.root.reload();
  await expect(getFieldsCanvas(surface.root)).toBeVisible({ timeout: 15_000 });
};

export const clickAddMyselfButton = async (root: Page) => {
  await root.getByRole("button", { name: "Add myself" }).click();
};

export const clickAddSignerButton = async (root: Page) => {
  await root.getByRole("button", { name: "Add signer" }).click();
};

export const setRecipientEmail = async (root: Page, index: number, email: string) => {
  await getRecipientEmailInputs(root).nth(index).fill(email);
};

export const setRecipientName = async (root: Page, index: number, name: string) => {
  await getRecipientNameInputs(root).nth(index).fill(name);
};

const getRecipientRoleButton = (row: Locator) =>
  row.locator('button[aria-haspopup="listbox"]').first();

export const setRecipientRole = async (
  root: Page,
  index: number,
  roleLabel: "Needs to sign" | "Receives copy",
) => {
  const row = getRecipientRows(root).nth(index);

  await getRecipientRoleButton(row).click();
  await root.getByRole("option", { name: roleLabel }).click();
};

export const turnOnSigningOrder = async (root: Page) => {
  await root.locator("#signingOrder").check();
};

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------

export type TEnvelopeEditorFieldButtonName =
  | "Signature"
  | "Email Auto"
  | "Name"
  | "Initials"
  | "Date signed Auto"
  | "Text"
  | "Checkbox";

export type TCanvasPosition = { x: number; y: number };

const getFieldsCanvas = (root: Page) => root.locator(".konva-container canvas").first();

/**
 * Place a field on the first page of the PDF by selecting it from the palette and
 * clicking the canvas.
 */
export const placeFieldOnCanvas = async (
  root: Page,
  fieldName: TEnvelopeEditorFieldButtonName,
  position: TCanvasPosition,
) => {
  await root.getByRole("button", { name: fieldName, exact: true }).click();

  const canvas = getFieldsCanvas(root);
  await expect(canvas).toBeVisible();
  await canvas.click({ position });
};
