import { expect } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

/** The editor's "Manage signers" dialog, for browser tests. */

export const signersDialog = () => page.getByRole("dialog", { name: "Manage signers" });
export const emailInputs = () => page.getByRole("textbox", { name: "Email", exact: true });
export const nameInputs = () => page.getByRole("textbox", { name: "Name", exact: true });

export const signerMenu = () => page.getByRole("button", { name: /^Fields for / });

/** With nobody to fill anything in yet, the button for who the fields are for opens the dialog itself. */
export const openManageSigners = async () => {
  const emptyButton = page.getByRole("button", { name: "Add who signs" });

  if (emptyButton.query()) {
    await emptyButton.click();
  } else {
    await signerMenu().click();
    await page.getByRole("menuitem", { name: "Manage signers" }).click();
  }

  await expect.element(signersDialog()).toBeVisible();
};

/** Closing saves, and the signers can't be opened again until that's done. */
export const closeManageSigners = async () => {
  await signersDialog().getByRole("button", { name: "Done" }).click();
  await expect.element(signersDialog()).not.toBeInTheDocument();
  await expect.element(signerMenu()).toBeEnabled();
};

export const chooseSigner = async (name: string) => {
  await signerMenu().click();
  await page.getByRole("menuitem", { name }).click();
};
