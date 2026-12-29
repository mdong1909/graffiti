import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { VendorProjects } from "./VendorProjects.tsx";

const PAINTING = { id: "paint", name: "Repainting", isClosed: false, issueCount: 3 };
const ROOF = { id: "roof", name: "Roof repairs", isClosed: false, issueCount: 2 };
const GATE = { id: "gate", name: "Side gate", isClosed: false, issueCount: 0 };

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
  const { onAdd } = draw([ROOF, GATE]);

  await page.getByRole("button", { name: "Add to project…" }).click();
  await dialog.getByRole("combobox", { name: "Project" }).click();
  await expect.element(page.getByRole("option", { name: /Side gate/ })).toBeVisible();
  await dialog.getByRole("combobox", { name: "Project" }).fill("roof");
  await expect.element(page.getByRole("option", { name: /Side gate/ })).not.toBeInTheDocument();
  await page.getByRole("option", { name: /Roof repairs/ }).click();
  await expect.element(dialog.getByText(/will see all 2 issues in it/)).toBeVisible();
  await dialog.getByRole("button", { name: "Add", exact: true }).click();

  await expect.poll(() => onAdd.mock.calls).toEqual([["roof"]]);
  await expect.element(dialog).not.toBeInTheDocument();
});

it("offers what was searched for as a new project's name", async () => {
  const { onCreate } = draw();

  await page.getByRole("button", { name: "Add to project…" }).click();
  await dialog.getByRole("combobox", { name: "Project" }).fill("Car park");
  await page.getByRole("option", { name: "New project…" }).click();
  await dialog.getByRole("button", { name: "Create project" }).click();

  await expect.poll(() => onCreate.mock.calls).toEqual([["Car park"]]);
});

it("asks only for a name when there is no other project", async () => {
  const { onCreate } = draw([]);

  await page.getByRole("button", { name: "Add to project…" }).click();
  await dialog.getByRole("textbox", { name: "New project’s name" }).fill("Side gate");
  await dialog.getByRole("button", { name: "Create project" }).click();

  await expect.poll(() => onCreate.mock.calls).toEqual([["Side gate"]]);
});

it("asks before it removes the vendor", async () => {
  const { onTakeOff } = draw();

  await page.getByRole("button", { name: "More for Repainting" }).click();
  await page.getByRole("menuitem", { name: "Remove from project…" }).click();
  expect(onTakeOff).not.toHaveBeenCalled();
  await dialog.getByRole("button", { name: "Remove", exact: true }).click();

  await expect.poll(() => onTakeOff.mock.calls).toEqual([["paint"]]);
});
