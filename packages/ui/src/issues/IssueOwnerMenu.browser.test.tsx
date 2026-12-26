import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { IssueOwnerMenu } from "./IssueOwnerMenu.tsx";

const NAMEY = { id: "namey", name: "Namey McFakerson", face: null };
const CASEY = { id: "casey", name: "Casey Example", face: null };

it("shows who has it even when there is nobody else to give it to", async () => {
  const onChange = vi.fn();

  renderInBrowser(
    <IssueOwnerMenu owner={NAMEY} people={[NAMEY]} viewerId={NAMEY.id} onChange={onChange} />,
  );
  await page.getByRole("button", { name: "Owner: Namey McFakerson" }).click();

  const current = page.getByRole("menuitem", { name: NAMEY.name });

  await expect.element(current).toHaveAttribute("aria-current", "true");
  await current.click();
  expect(onChange).not.toHaveBeenCalled();
});

it("offers the viewer to take it once, beside whoever has it", async () => {
  const onChange = vi.fn();

  renderInBrowser(
    <IssueOwnerMenu
      owner={CASEY}
      people={[CASEY, NAMEY]}
      viewerId={NAMEY.id}
      onChange={onChange}
    />,
  );
  await page.getByRole("button", { name: "Owner: Casey Example" }).click();

  await expect.element(page.getByRole("menuitem", { name: CASEY.name })).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: NAMEY.name })).not.toBeInTheDocument();
  await page.getByRole("menuitem", { name: "Take it" }).click();
  expect(onChange).toHaveBeenCalledExactlyOnceWith(NAMEY.id);
});
