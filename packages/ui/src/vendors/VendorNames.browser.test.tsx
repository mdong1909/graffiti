import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { VendorNames } from "./VendorNames.tsx";

const PAINTERS = { id: "paint", name: "Example Painters Pte. Ltd." };
const LIFTS = { id: "lift", name: "Example Lifts (Singapore) Pte. Ltd." };

it("counts several, and lists each in full to take off, except one that is kept", async () => {
  const removed: Array<string> = [];

  renderInBrowser(
    <VendorNames
      vendors={[PAINTERS, { ...LIFTS, isKept: true, note: "They opened it" }]}
      removeLabel="Stop sharing with"
      onRemove={(id) => removed.push(id)}
    />,
  );

  await expect.element(page.getByText("2 vendors")).toBeVisible();
  await expect.element(page.getByText(LIFTS.name)).not.toBeInTheDocument();
  await page.getByRole("button", { name: /^2 vendors/ }).click();

  const list = page.getByRole("dialog", { name: "Vendors" });

  await expect.element(list.getByText(LIFTS.name)).toBeVisible();
  await expect.element(list.getByText("They opened it")).toBeVisible();
  expect(list.getByRole("button").elements()).toHaveLength(1);
  await list.getByRole("button", { name: `Stop sharing with ${PAINTERS.name}` }).click();
  expect(removed).toEqual(["paint"]);
  await expect.element(list).not.toBeInTheDocument();
});

it("keeps one vendor's name on one line, however little room there is", async () => {
  renderInBrowser(
    <div style={{ width: 90 }}>
      <VendorNames vendors={[LIFTS]} />
    </div>,
  );

  const button = page.getByRole("button", { name: LIFTS.name });

  await expect.element(button).toBeVisible();
  expect(button.element().textContent).toMatch(/Example Lifts$/);
  expect(button.element().getBoundingClientRect().width).toBeLessThanOrEqual(90);
  expect(button.element().getBoundingClientRect().height).toBeLessThan(30);
});
