import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { VendorProjects } from "./VendorProjects.tsx";

const PAINTING = { id: "paint", name: "Repainting", isClosed: false, issueCount: 3 };
const ROOF = { id: "roof", name: "Roof repairs", isClosed: false, issueCount: 2 };

const draw = (choices = [ROOF]) => {
  const succeed = async () => await Promise.resolve(undefined);
  const actions = {
    onAdd: vi.fn(succeed),
    onCreate: vi.fn(succeed),
    onTakeOff: vi.fn(succeed),
  };

  renderInBrowser(
    <VendorProjects
      vendorName="Example Painters"
      projects={[{ ...PAINTING, href: "/issues?project=paint" }]}
      choices={choices}
      canAdd
      maxName={100}
      {...actions}
    />,
  );

  return actions;
};

const dialog = page.getByRole("dialog");

it("says what the vendor will see before it goes on a project", async () => {
  const { onAdd } = draw();

  await page.getByRole("button", { name: "Add to project…" }).click();
  await dialog.getByRole("radio", { name: "Roof repairs" }).click();
  await expect.element(dialog.getByText(/will see all 2 issues in it/)).toBeVisible();
  await dialog.getByRole("button", { name: "Add", exact: true }).click();

  await expect.poll(() => onAdd.mock.calls).toEqual([["roof"]]);
  await expect.element(dialog).not.toBeInTheDocument();
});

it("asks only for a name when there is no other project", async () => {
  const { onCreate } = draw([]);

  await page.getByRole("button", { name: "Add to project…" }).click();
  await dialog.getByRole("textbox", { name: "New project’s name" }).fill("Side gate");
  await dialog.getByRole("button", { name: "Create project" }).click();

  await expect.poll(() => onCreate.mock.calls).toEqual([["Side gate"]]);
});

it("asks before it takes the vendor off", async () => {
  const { onTakeOff } = draw();

  await page.getByRole("button", { name: "More for Repainting" }).click();
  await page.getByRole("menuitem", { name: "Take off…" }).click();
  expect(onTakeOff).not.toHaveBeenCalled();
  await dialog.getByRole("button", { name: "Take off", exact: true }).click();

  await expect.poll(() => onTakeOff.mock.calls).toEqual([["paint"]]);
});
