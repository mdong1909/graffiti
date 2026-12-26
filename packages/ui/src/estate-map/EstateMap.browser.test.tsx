import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import { parseMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import type { Marker } from "@graffiti/shared/estate-map/map-file.ts";
import { mouse } from "@graffiti/testing/mouse";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { EstateMap } from "./EstateMap.tsx";

const drawMap = async () => {
  await page.viewport(1200, 1000);

  const parsed = parseMapFile(JSON.stringify(exampleEstate));

  if (parsed.estate === null) {
    throw new Error("The example can't be read");
  }

  const saved: Array<Marker> = [];

  await renderInBrowser(
    <EstateMap
      estate={parsed.estate}
      onSave={async (marker) => {
        saved.push(marker);
      }}
      onRemove={async () => {}}
    />,
  );

  return { saved };
};

const pool = () => page.getByRole("button", { name: "Main pool", exact: true });

const getMiddle = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();

  return { x: left + width / 2, y: top + height / 2 };
};

const drag = async (from: { x: number; y: number }, across: number, down: number) => {
  await mouse.move(from.x, from.y);
  await mouse.down();
  await mouse.move(from.x + across, from.y + down, { steps: 5 });
  await mouse.up();
};

describe("EstateMap", () => {
  it("moves with a drag, without picking what the drag started on", async () => {
    await drawMap();

    const before = getMiddle(pool().element());

    await drag(before, 60, 40);

    const after = getMiddle(pool().element());

    expect(after.x - before.x).toBeCloseTo(60, 0);
    expect(after.y - before.y).toBeCloseTo(40, 0);
    await expect.element(pool()).toHaveAttribute("aria-pressed", "false");

    await pool().click();
    await expect.element(pool()).toHaveAttribute("aria-pressed", "true");
  });

  it("stays put when a press that left it was let go outside", async () => {
    await drawMap();

    const map = page.getByRole("group", { name: /^Plan of the estate/ }).element();
    const { left, top } = map.getBoundingClientRect();
    const before = getMiddle(pool().element());

    await mouse.move(left + 100, top + 2);
    await mouse.down();
    await mouse.move(left + 100, top - 20);
    await mouse.up();
    await mouse.move(left + 100, top + 60, { steps: 5 });

    expect(getMiddle(pool().element())).toEqual(before);
  });

  it("zooms and turns with its buttons, and goes back to the whole map", async () => {
    await drawMap();

    const before = pool().element().getBoundingClientRect();

    await expect.element(page.getByRole("button", { name: "Whole map" })).toBeDisabled();
    await page.getByRole("button", { name: "Zoom in" }).click();
    expect(pool().element().getBoundingClientRect().width).toBeCloseTo(before.width * 1.5, 0);

    await page.getByRole("button", { name: "Turn right" }).click();
    await page.getByRole("button", { name: "Turn right" }).click();
    expect(pool().element().getBoundingClientRect().height).toBeCloseTo(before.width * 1.5, 0);

    await page.getByRole("button", { name: "Whole map" }).click();
    expect(pool().element().getBoundingClientRect().x).toBeCloseTo(before.x, 0);
  });

  it("puts a note where it's pressed once the map is moved, enlarged and turned", async () => {
    const { saved } = await drawMap();

    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Turn right" }).click();
    await drag(getMiddle(pool().element()), -40, 30);

    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("menuitem", { name: "Note" }).click();

    const pressed = getMiddle(pool().element());

    await mouse.move(pressed.x, pressed.y);
    await mouse.down();
    await mouse.up();
    await page.getByRole("textbox", { name: "Note" }).fill("Loose tile");
    await page.getByRole("button", { name: "Add note" }).click();

    await expect.poll(() => saved).toMatchObject([{ note: "Loose tile", placeId: "main-pool" }]);
  });

  it("brings what's searched for into sight", async () => {
    await drawMap();

    for (let step = 0; step < 4; step += 1) {
      await page.getByRole("button", { name: "Zoom in" }).click();
    }

    const map = page.getByRole("group", { name: /^Plan of the estate/ }).element();
    const isInSight = () => {
      const { x, y } = getMiddle(pool().element());
      const { left, right, top, bottom } = map.getBoundingClientRect();

      return x > left && x < right && y > top && y < bottom;
    };

    await drag(getMiddle(map), 0, -400);
    await drag(getMiddle(map), 0, -400);
    await drag(getMiddle(map), 0, -400);
    expect(isInSight()).toBe(false);

    await userEvent.fill(page.getByRole("combobox").first().element(), "Main pool");
    await page.getByRole("option", { name: "Main pool" }).click();

    await expect.poll(isInSight).toBe(true);
  });
});
