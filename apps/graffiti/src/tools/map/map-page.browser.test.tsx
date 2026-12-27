import type { EquipmentForMap } from "@graffiti/shared/equipment/equipment-for-map.ts";
import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { createAnsweredFate } from "../../client/fate/answer-fate";
import { TeamProvider } from "../../client/team/team-provider";
import { PageWithoutServer } from "../esignature/testing/browser-page";
import { TEAM } from "../esignature/testing/draw-editor";
import { MapPage } from "./map-page";

type Answers = Parameters<typeof createAnsweredFate>[0];

type DrawMapOptions = {
  isAdmin?: boolean;
  file?: string | null;
  answers?: Answers;
  equipment?: ReadonlyArray<EquipmentForMap>;
  address?: string;
};

const EXAMPLE = JSON.stringify(exampleEstate);

const EQUIPMENT = [
  { id: "lift-1", name: "Lift 1", icon: "elevator", summary: "Lifts · Block A", isPast: false },
];

const LIFT_PIN = {
  id: "pin",
  kind: "equipment",
  equipmentId: "lift-1",
  floorId: "ground",
  at: [344, 192],
};

const drawMap = async ({
  isAdmin = false,
  file = EXAMPLE,
  answers = {},
  equipment = [],
  address = "/map",
}: DrawMapOptions) => {
  await renderPageInBrowser(
    <PageWithoutServer
      fate={createAnsweredFate({
        recordTags: () => ({
          id: "tags",
          canEdit: true,
          choices: [{ id: "lift", name: "Lifts", source: "Equipment", decision: null }],
        }),
        ...answers,
      })}
      address={address}
    >
      <TeamProvider
        team={{
          ...TEAM,
          access: {
            role: EstateMemberRole.COUNCIL,
            isAdmin,
          },
        }}
      >
        <MapPage file={file} equipment={equipment} />
      </TeamProvider>
    </PageWithoutServer>,
  );
};

describe("MapPage", () => {
  it("is locked until there's a map, and sends only an admin to the settings", async () => {
    await drawMap({ file: null });

    await expect.element(page.getByText(/locked until an admin adds/)).toBeVisible();
    expect(page.getByRole("link").elements()).toEqual([]);
  });

  it("sends an admin to where the map is added", async () => {
    await drawMap({ file: null, isAdmin: true });

    await expect
      .element(page.getByRole("link", { name: "Add the map" }))
      .toHaveAttribute("href", "/settings/estate#map");
  });

  it("keeps what was typed when a note can't be saved, and says so", async () => {
    await drawMap({});

    await page.getByRole("button", { name: "Main pool", exact: true }).click();
    await page.getByRole("button", { name: "Add note" }).click();
    await page.getByRole("textbox", { name: "Note" }).fill("Pump cover is loose");
    await page.getByRole("button", { name: "Add note" }).click();

    await expect.element(page.getByText("Couldn’t save it. Try again.")).toBeVisible();
    await expect
      .element(page.getByRole("textbox", { name: "Note" }))
      .toHaveValue("Pump cover is loose");
  });

  it("offers no equipment before there is any", async () => {
    await drawMap({});

    await page.getByRole("button", { name: "Add", exact: true }).click();

    await expect.element(page.getByRole("menuitem", { name: "Camera" })).toBeVisible();
    await expect.element(page.getByRole("menuitem", { name: "Note" })).toBeVisible();
    expect(page.getByRole("menuitem", { name: "Equipment" }).elements()).toEqual([]);
  });

  it("puts the equipment it was opened for where the map is pressed", async () => {
    const addPin = vi.fn(() => ({ id: "map", file: EXAMPLE, equipment: EQUIPMENT }));

    await drawMap({
      equipment: EQUIPMENT,
      address: "/map?open=lift-1",
      answers: { "estateMap.addPin": addPin },
    });

    await expect.element(page.getByText("Press the map where Lift 1 is.")).toBeVisible();
    await page.getByRole("button", { name: "Main pool", exact: true }).click();
    await page.getByRole("button", { name: "Add equipment" }).click();

    await expect
      .poll(() => addPin.mock.calls)
      .toMatchObject([[{ kind: "equipment", equipmentId: "lift-1", placeId: "main-pool" }]]);
  });

  it("opens on equipment that's on the map, with a way back to it", async () => {
    await drawMap({
      equipment: EQUIPMENT,
      address: "/map?open=lift-1",
      file: JSON.stringify({ ...exampleEstate, markers: [LIFT_PIN] }),
    });

    await expect.element(page.getByRole("heading", { name: "Lift 1" })).toBeVisible();
    await page.getByRole("button", { name: "Edit tags" }).click();
    await expect.element(page.getByRole("checkbox", { name: "Lifts" })).toBeChecked();
    await expect
      .element(page.getByRole("link", { name: "Open in Equipment" }))
      .toHaveAttribute("href", "/equipment?open=lift-1");
  });
});
