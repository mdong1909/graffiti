import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

export const expectTextToBeVisible = async (page: Page, text: string) => {
  await expect(page.getByText(text).first()).toBeVisible();
};

export const expectStatusTextToBeVisible = async (page: Page, text: string) => {
  await expect(page.locator('[role="status"]').getByText(text)).toBeVisible();
};

const DROPDOWN_OPEN_ATTEMPTS = 3;

/**
 * Radix draws a menu off screen until it has measured its trigger. When the table re-renders while
 * the menu opens, the trigger it measured is gone and the menu stays off screen, so a click on an
 * item fails with "outside of the viewport". Reopen until the menu is on screen.
 */
export const openDropdownMenu = async (page: Page, dropdownButton: Locator) => {
  const menu = page.getByRole("menu");

  for (let attempt = 1; attempt <= DROPDOWN_OPEN_ATTEMPTS; attempt++) {
    await dropdownButton.focus();
    await page.keyboard.press("Enter");

    try {
      await expect(menu).toBeInViewport({ timeout: 2000 });

      return;
    } catch (error) {
      if (attempt === DROPDOWN_OPEN_ATTEMPTS) {
        throw error;
      }

      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
    }
  }
};

/**
 * Opens a row's menu and clicks one of its items. The table can still re-render after the menu has
 * opened, which closes it again; a click that finds the menu gone reopens it and tries again.
 */
export const clickDropdownMenuItem = async (page: Page, dropdownButton: Locator, name: string) => {
  const item = page.getByRole("menu").getByRole("menuitem", { name });

  await expect(async () => {
    if (!(await item.isVisible())) {
      await openDropdownMenu(page, dropdownButton);
    }

    await item.click({ timeout: 2000 });
  }).toPass();
};
