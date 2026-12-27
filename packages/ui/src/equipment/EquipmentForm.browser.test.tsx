import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { EquipmentForm } from "./EquipmentForm.tsx";

describe("EquipmentForm", () => {
  it("can't be changed while it's being saved, and can again when that fails", async () => {
    let fail = () => {};
    const saving = new Promise<string>((resolve) => {
      fail = () => resolve("Couldn’t save it.");
    });

    await renderInBrowser(
      <EquipmentForm
        vendors={[]}
        categories={[]}
        actions={{
          create: async () => await saving,
          update: async () => {},
        }}
        onClose={() => {}}
      />,
    );

    const name = page.getByRole("textbox", { name: "Name" });

    await name.fill("Pump");
    await page.getByRole("button", { name: "Add equipment" }).click();
    await expect.element(name).toBeDisabled();

    fail();
    await expect.element(page.getByText("Couldn’t save it.")).toBeVisible();
    await expect.element(name).toBeEnabled();
    await expect.element(name).toHaveValue("Pump");
  });

  it("closes the list of vendors on Esc before it closes itself", async () => {
    const onClose = vi.fn();

    await renderInBrowser(
      <EquipmentForm
        vendors={["Up Example"]}
        categories={[]}
        actions={{
          create: async () => {},
          update: async () => {},
        }}
        onClose={onClose}
      />,
    );

    await page.getByRole("combobox", { name: "Vendor" }).fill("Up");
    await expect.element(page.getByRole("option", { name: "Up Example" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("option", { name: "Up Example" })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it.each(["Control", "Meta"])("submits from Notes with %s+Enter", async (modifier) => {
    const create = vi.fn(async () => "Couldn’t save it.");

    await renderInBrowser(
      <EquipmentForm
        vendors={[]}
        categories={[]}
        actions={{ create, update: async () => {} }}
        onClose={() => {}}
      />,
    );

    const submit = page.getByRole("button", { name: "Add equipment", exact: true });
    expect(submit.element().textContent).toBe("Add equipment");
    const hint = page.getByRole("tooltip").getByText("Enter", { exact: true });
    await expect.element(hint).not.toBeInTheDocument();
    await submit.hover();
    await expect.element(hint).toBeVisible();

    const notes = page.getByRole("textbox", { name: "Notes" });
    const shortcut = `{${modifier}>}{Enter}{/${modifier}}`;

    await notes.click();
    await expect.element(hint).not.toBeInTheDocument();
    await userEvent.keyboard(shortcut);
    await expect.element(page.getByText("Give it a name")).toBeVisible();
    expect(create).not.toHaveBeenCalled();

    await page.getByRole("textbox", { name: "Name" }).fill("Pump");
    await notes.click();
    await userEvent.keyboard("First{Enter}Second");
    await expect.element(notes).toHaveValue("First\nSecond");
    expect(create).not.toHaveBeenCalled();

    await userEvent.keyboard(shortcut);
    await expect.element(page.getByText("Couldn’t save it.")).toBeVisible();
    expect(create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ name: "Pump", notes: "First\nSecond" }),
    );
  });

  it("says what's wrong on the field, and saves nothing", async () => {
    await renderInBrowser(
      <EquipmentForm
        vendors={[]}
        categories={[]}
        actions={{
          create: async () => "It was sent",
          update: async () => {},
        }}
        onClose={() => {}}
      />,
    );

    await page.getByRole("textbox", { name: "Name" }).fill("   ");
    await page.getByRole("button", { name: "Add equipment" }).click();

    await expect.element(page.getByText("Give it a name")).toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveFocus();
    expect(page.getByText("It was sent").query()).toBeNull();
  });
});
