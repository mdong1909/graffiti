import type { Equipment, EquipmentItem } from "@graffiti/shared/equipment/equipment.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { createAnsweredFate } from "../../client/fate/answer-fate";
import { TeamProvider } from "../../client/team/team-provider";
import { PageWithoutServer } from "../esignature/testing/browser-page";
import { TEAM } from "../esignature/testing/draw-editor";
import { EquipmentPage } from "./equipment-page";

const makeItem = (number: number, changes: Partial<EquipmentItem> = {}): EquipmentItem => ({
  id: `treadmill-${number}`,
  name: `Treadmill ${number}`,
  location: "",
  retiredOn: null,
  units: [
    { id: `unit-${number}`, serialNumber: `SN-${number}`, installedOn: null, replacedOn: null },
  ],
  ...changes,
});

const GYM = { id: "gym", name: "Gym" };

const TREADMILLS: Equipment = {
  id: "treadmills",
  name: "Treadmills",
  icon: "treadmill",
  location: "Gym",
  categories: [GYM],
  vendor: "Runwell Example",
  vendorId: "runwell",
  model: "",
  notes: "",
  count: null,
  retiredOn: null,
  items: [makeItem(1), makeItem(2)],
  files: [
    { id: "all", fileId: "file_1", name: "Contract", itemId: null, unitId: null },
    {
      id: "first",
      fileId: "file_2",
      name: "Warranty",
      itemId: "treadmill-1",
      unitId: "unit-1",
    },
  ],
};

const CHAIRS: Equipment = {
  ...TREADMILLS,
  id: "chairs",
  name: "Lounge chairs",
  location: "Pool",
  categories: [],
  vendor: null,
  vendorId: null,
  count: 12,
  items: [],
  files: [],
};

type Answers = Parameters<typeof createAnsweredFate>[0];

const drawEquipment = async (answers: Answers = {}, address = "/equipment") =>
  await renderPageInBrowser(
    <PageWithoutServer fate={createAnsweredFate(answers)} address={address}>
      <TeamProvider
        team={{
          ...TEAM,
          access: {
            role: EstateMemberRole.COUNCIL,
            isAdmin: false,
          },
        }}
      >
        <EquipmentPage
          equipment={[
            CHAIRS,
            TREADMILLS,
            { ...CHAIRS, id: "old", name: "Old pump", retiredOn: "2026-01-02" },
          ]}
          files={[{ id: "file_1", name: "Contract" }]}
          vendors={["Runwell Example"]}
          categories={[GYM]}
          mapped={["treadmill-1"]}
          today="2026-12-26"
          onAdded={async () => {}}
        />
      </TeamProvider>
    </PageWithoutServer>,
  );

const tileOf = (name: RegExp) => page.getByRole("button", { name });
const readTiles = () =>
  tileOf(/^(Lounge chairs|Treadmills)/)
    .elements()
    .map((tile) => (tile.textContent.includes("Treadmills") ? "Treadmills" : "Lounge chairs"));
const panelOf = (name: string) => page.getByRole("dialog", { name });

describe("EquipmentPage", () => {
  it("sorts by place, and keeps retired ones apart", async () => {
    await drawEquipment();

    expect(page.getByRole("searchbox").query()).toBeNull();
    expect(tileOf(/Old pump/).query()).toBeNull();
    expect(readTiles()).toEqual(["Lounge chairs", "Treadmills"]);

    await page.getByRole("button", { name: "Sorted by A to Z" }).click();
    await page.getByRole("menuitemradio", { name: "Location" }).click();
    await expect.poll(readTiles).toEqual(["Treadmills", "Lounge chairs"]);

    await page.getByRole("button", { name: "Retired" }).click();
    await tileOf(/Old pump/).click();
    await expect
      .element(panelOf("Old pump").getByRole("button", { name: "Put back in use" }))
      .toBeVisible();
  });

  it("opens an item from a link, with its files and not another's, and goes back to its tile", async () => {
    await drawEquipment({}, "/equipment?open=treadmill-2");

    const item = panelOf("Treadmill 2");

    await expect.element(item.getByText("Contract")).toBeVisible();
    expect(item.getByText("Warranty").query()).toBeNull();

    await item.getByRole("button", { name: "Treadmills" }).click();
    await expect.element(panelOf("Treadmills").getByText("Warranty")).toBeVisible();
  });

  it("links what's on the map to its place, and offers to put the rest there", async () => {
    await drawEquipment({}, "/equipment?open=treadmill-1");

    await expect
      .element(panelOf("Treadmill 1").getByRole("link", { name: "Show on the map" }))
      .toHaveAttribute("href", "/map?open=treadmill-1");

    await panelOf("Treadmill 1").getByRole("button", { name: "Treadmills" }).click();
    await expect.element(panelOf("Treadmills")).toBeVisible();
    expect(
      panelOf("Treadmills")
        .getByRole("link", { name: /the map/ })
        .query(),
    ).toBeNull();

    await panelOf("Treadmills")
      .getByRole("button", { name: /^Treadmill 2/ })
      .click();
    await expect
      .element(panelOf("Treadmill 2").getByRole("link", { name: "Put on the map" }))
      .toHaveAttribute("href", "/map?open=treadmill-2");
  });

  it("opens the form on C where the button is an icon", async () => {
    const before = { width: window.innerWidth, height: window.innerHeight };

    onTestFinished(async () => await page.viewport(before.width, before.height));
    await page.viewport(400, 800);
    await drawEquipment({});
    await expect.element(page.getByRole("button", { name: "Add equipment" })).toBeVisible();
    await userEvent.keyboard("c");
    await expect.element(panelOf("Add equipment")).toBeVisible();
  });

  it("closes a new one on Esc and has what was typed when it's opened again, until it's saved", async () => {
    await drawEquipment({ "equipment.create": () => ({ ...TREADMILLS, id: "pump" }) });
    await userEvent.keyboard("c");

    const form = panelOf("Add equipment");
    const name = form.getByRole("textbox", { name: "Name" }).first();

    await name.fill("Pumps");
    await form.getByRole("textbox", { name: "How many" }).fill("2");
    await form.getByRole("textbox", { name: "Serial number" }).last().fill("SN-2");
    await userEvent.keyboard("{Escape}");
    await expect.element(form).not.toBeInTheDocument();

    await userEvent.keyboard("c");
    await expect.element(name).toHaveValue("Pumps");
    await expect
      .element(form.getByRole("textbox", { name: "Serial number" }).last())
      .toHaveValue("SN-2");
    await form.getByRole("button", { name: "Add equipment" }).click();
    await expect.element(form).not.toBeInTheDocument();

    await page.getByRole("button", { name: "Add equipment" }).click();
    await expect.element(name).toHaveValue("");
    await form.getByRole("button", { name: "Cancel" }).click();
  });

  it("adds a suggested estate tag to equipment only after a click", async () => {
    const create = vi.fn(() => ({ ...TREADMILLS, id: "bike" }));
    await drawEquipment({ "equipment.create": create });
    await page.getByRole("button", { name: "Add equipment" }).click();
    const form = panelOf("Add equipment");
    await form.getByRole("textbox", { name: "Name" }).fill("Gym bike");
    const suggestion = form.getByRole("button", { name: "Add tag Gym" });
    await suggestion.click();
    await expect.element(suggestion).not.toBeInTheDocument();
    await form.getByRole("button", { name: "Add equipment" }).click();
    await expect.element(form).not.toBeInTheDocument();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ categoryIds: ["gym"] }));
  });

  it("names several at once after what they are, and sends each one", async () => {
    const create = vi.fn(() => ({ ...TREADMILLS, id: "chairs" }));

    await drawEquipment({ "equipment.create": create });
    await page.getByRole("button", { name: "Add equipment" }).click();

    const form = panelOf("Add equipment");

    await form.getByRole("textbox", { name: "Name" }).fill("Defibrillators");
    await form.getByRole("textbox", { name: "How many" }).fill("2");
    await form.getByRole("textbox", { name: "Where" }).last().fill("Guardhouse");
    await form.getByRole("button", { name: "Add equipment" }).click();
    await expect.element(form).not.toBeInTheDocument();

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Defibrillators",
        count: null,
        items: [
          { name: "Defibrillator 1", location: "", serialNumber: "" },
          { name: "Defibrillator 2", location: "Guardhouse", serialNumber: "" },
        ],
      }),
    );
  });

  it("keeps what was typed about the first one when the number goes up from one and back down", async () => {
    const create = vi.fn(() => ({ ...TREADMILLS, id: "pump" }));

    await drawEquipment({ "equipment.create": create });
    await page.getByRole("button", { name: "Add equipment" }).click();

    const form = panelOf("Add equipment");
    const serialNumber = form.getByRole("textbox", { name: "Serial number" });

    await form.getByRole("textbox", { name: "Name" }).fill("Pumps");
    await serialNumber.fill("SN-9");
    await form.getByRole("textbox", { name: "How many" }).fill("2");
    await expect.element(serialNumber.first()).toHaveValue("SN-9");

    await form.getByRole("textbox", { name: "Name" }).nth(1).fill("Main pump");
    await form.getByRole("textbox", { name: "Where" }).nth(1).fill("Basement");
    await form
      .getByRole("button", { name: /^(Remove|Delete)/ })
      .last()
      .click();
    await expect.element(serialNumber).toHaveValue("SN-9");
    await form.getByRole("button", { name: "Add equipment" }).click();
    await expect.element(form).not.toBeInTheDocument();

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        location: "Basement",
        count: null,
        items: [{ name: "Main pump", location: "Basement", serialNumber: "SN-9" }],
      }),
    );
  });

  it("can't add a row past the most that can be listed at once", async () => {
    await drawEquipment();
    await page.getByRole("button", { name: "Add equipment" }).click();

    const form = panelOf("Add equipment");
    const add = form.getByRole("button", { name: "Add item" });

    await form.getByRole("textbox", { name: "How many" }).fill("199");
    await add.click();
    await expect.element(form.getByRole("textbox", { name: "How many" })).toHaveValue("200");
    await expect.element(add).toBeDisabled();
  });

  it("keeps the form and says so when it can't be saved", async () => {
    await drawEquipment();
    await page.getByRole("button", { name: "Add equipment" }).click();

    const form = panelOf("Add equipment");

    await form.getByRole("textbox", { name: "Name" }).fill("Pump");
    await form.getByRole("button", { name: "Add equipment" }).click();

    await expect.element(form.getByText("Couldn’t save it. Try again.")).toBeVisible();
    await expect.element(form.getByRole("textbox", { name: "Name" })).toHaveValue("Pump");
  });
});
