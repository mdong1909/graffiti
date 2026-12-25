import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { describe, expect, it } from "vite-plus/test";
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
};

const EXAMPLE = JSON.stringify(exampleEstate);

const drawMap = async ({ isAdmin = false, file = EXAMPLE, answers = {} }: DrawMapOptions) => {
  await renderPageInBrowser(
    <PageWithoutServer fate={createAnsweredFate(answers)} address="/map">
      <TeamProvider
        team={{
          ...TEAM,
          access: {
            role: TeamMemberRole.COUNCIL,
            isAdmin,
          },
        }}
      >
        <MapPage file={file} />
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

  it("offers notes and cameras, and no equipment", async () => {
    await drawMap({});

    await page.getByRole("button", { name: "Add", exact: true }).click();

    await expect.element(page.getByRole("menuitem", { name: "Camera" })).toBeVisible();
    await expect.element(page.getByRole("menuitem", { name: "Note" })).toBeVisible();
    expect(page.getByRole("menuitem", { name: "Equipment" }).elements()).toEqual([]);
  });
});
