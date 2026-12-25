import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

type DocumentStatusCounts = {
  inbox?: number;
  pending?: number;
  completed?: number;
  draft?: number;
  cancelled?: number;
  rejected?: number;
  expired?: number;
  all?: number;
};

const STATUS_KEYS = {
  inbox: "INBOX",
  pending: "PENDING",
  completed: "COMPLETED",
  draft: "DRAFT",
  cancelled: "CANCELLED",
  rejected: "REJECTED",
  expired: "EXPIRED",
  all: "ALL",
} as const;

/**
 * Check the counts for multiple document statuses in one go via the
 * visually hidden stats rendered alongside the filters.
 *
 * When `all` is provided the status filter is also cleared and the
 * unfiltered table count (or empty state) is verified.
 */
export const checkDocumentCounts = async (page: Page, counts: DocumentStatusCounts) => {
  for (const [key, status] of Object.entries(STATUS_KEYS)) {
    const count = counts[key as keyof typeof STATUS_KEYS];

    if (count === undefined) {
      continue;
    }

    await expect(page.getByTestId(`documents-status-count-${status}`)).toHaveText(count.toString());
  }

  if (counts.all !== undefined) {
    await clearDocumentStatusFilter(page);

    if (counts.all === 0) {
      await expect(page.getByTestId("empty-document-state")).toBeVisible();
      return;
    }

    await expectDocumentTotal(page, counts.all);
  }
};

const openDocumentFilter = async (page: Page, filter: "Status" | "Sender") => {
  await page.getByRole("button", { name: new RegExp(`^${filter}(:|$)`), expanded: false }).click();
};

/**
 * Pick a status in the documents filters.
 *
 * No-op if the status is already picked, since picking it again would take it off.
 */
export const selectDocumentStatusFilter = async (page: Page, statusName: string) => {
  const currentStatus = new URL(page.url()).searchParams.get("status");

  if (currentStatus === statusName.toUpperCase()) {
    return;
  }

  await openDocumentFilter(page, "Status");
  await page.getByRole("menuitemcheckbox", { name: new RegExp(`^${statusName}`) }).click();

  // The URL changes once the filtered page has loaded. Acting on a row before that acts on the previous list.
  await page.waitForURL((url) => url.searchParams.get("status") === statusName.toUpperCase());
};

/** Pick a sender in the documents filters. */
export const toggleDocumentSenderFilter = async (page: Page, senderName: string) => {
  await openDocumentFilter(page, "Sender");
  await page.getByRole("menuitemcheckbox", { name: senderName }).click();
  await page.waitForURL(/senderIds/);

  // The menu stays open while someone picks, so it's closed before acting on the table under it.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
};

/** Take the status off, returning to every document. */
const clearDocumentStatusFilter = async (page: Page) => {
  const currentStatus = new URL(page.url()).searchParams.get("status");

  if (!currentStatus) {
    return;
  }

  await openDocumentFilter(page, "Status");
  await page.getByRole("menuitem", { name: "Clear" }).click();
  await page.waitForURL((url) => !url.searchParams.has("status"));
};

/**
 * Apply a status filter (or 'All' to clear it) and verify both the hidden
 * stats count and the resulting table.
 *
 * The count is not asserted against the stats for 'All', since tests use it
 * with search queries applied which only the table respects.
 */
export const checkDocumentTabCount = async (page: Page, tabName: string, count: number) => {
  if (tabName === "All") {
    await clearDocumentStatusFilter(page);
  } else {
    await expect(page.getByTestId(`documents-status-count-${tabName.toUpperCase()}`)).toHaveText(
      count.toString(),
    );

    await selectDocumentStatusFilter(page, tabName);
  }

  if (count === 0) {
    await expect(page.getByTestId("empty-document-state")).toBeVisible();
    return;
  }

  await expectDocumentTotal(page, count);
};

/** Checks the total beside the documents table's page controls ("1–3 of 3"). */
export const expectDocumentTotal = async (page: Page, count: number) => {
  await expect(page.getByText(new RegExp(`^\\d+–\\d+ of ${count}$`))).toBeVisible();
};

/** Opens a document from the list, on its file. The menu there has what can be done with it. */
export const openDocument = async (page: Page, title: string) => {
  await page.locator("tr", { hasText: title }).first().getByRole("link").click();
  await expect(page.getByTestId("document-page-view-action-btn")).toBeVisible();

  return page.getByTestId("document-page-view-action-btn");
};

/** Ticks a draft in the list and deletes it. */
export const deleteDraft = async (page: Page, title: string) => {
  await page.locator("tr", { hasText: title }).first().getByRole("checkbox").click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
};

/** Turns an open file's panel from its PDF to who signs it. */
export const showFileDetails = async (page: Page) => {
  await page.getByRole("dialog").locator("label").filter({ hasText: "Details" }).click();
};
