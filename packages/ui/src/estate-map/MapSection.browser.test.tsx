import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { MapSection } from "./MapSection.tsx";

const EXAMPLE = JSON.stringify(exampleEstate);

const drawSection = async (problem?: string) => {
  const Settings = () => {
    const [estate, setEstate] = useState<Estate | null>(null);

    return (
      <MapSection
        estate={estate}
        onImport={async (file) => {
          if (problem) {
            return problem;
          }

          setEstate(file);
        }}
      />
    );
  };

  await renderInBrowser(<Settings />);
  await page.getByRole("button", { name: "Add map" }).click();
};

const upload = async (text: string) => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');

  if (!input) {
    throw new Error("There's nowhere to put a file");
  }

  await userEvent.upload(input, new File([text], "map.json", { type: "application/json" }));
};

describe("MapSection", () => {
  it("says what's wrong with a file, and adds a good one once it's been looked over", async () => {
    await drawSection();

    await upload(JSON.stringify({ ...exampleEstate, version: 2 }));
    await expect
      .element(page.getByText("It was made for another version of the map"))
      .toBeVisible();

    await upload(EXAMPLE);
    await page.getByRole("button", { name: "Use this map" }).click();

    await expect.element(page.getByRole("button", { name: "Replace map" })).toBeVisible();
    await expect.element(page.getByText("6 towers, 52 stacks, Ground and Basement")).toBeVisible();
  });

  it("keeps the file it was given when the map can't be saved, and says why", async () => {
    await drawSection("Couldn’t save the map. Try again.");

    await upload(EXAMPLE);
    await page.getByRole("button", { name: "Use this map" }).click();

    await expect.element(page.getByText("Couldn’t save the map. Try again.")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Use this map" })).toBeEnabled();
  });
});
