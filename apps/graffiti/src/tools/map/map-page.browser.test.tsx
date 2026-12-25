import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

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
  const Page = () => {
    const [shown, setShown] = useState(file);

    return <MapPage file={shown} onImported={async () => setShown(EXAMPLE)} />;
  };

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
        <Page />
      </TeamProvider>
    </PageWithoutServer>,
  );
};

const upload = async (text: string) => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');

  if (!input) {
    throw new Error("There's nowhere to put a file");
  }

  await userEvent.upload(input, new File([text], "map.json", { type: "application/json" }));
};

describe("MapPage", () => {
  it("tells someone who can't import a map to ask an admin", async () => {
    await drawMap({ file: null });

    await expect.element(page.getByText(/An admin can/)).toBeVisible();
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it("says what's wrong with a file, and saves a good one", async () => {
    await drawMap({
      isAdmin: true,
      file: null,
      answers: {
        "estateMap.import": () => ({ id: "map", file: EXAMPLE }),
      },
    });

    await upload(JSON.stringify({ ...exampleEstate, version: 2 }));
    await expect
      .element(page.getByText("It was made for another version of the map"))
      .toBeVisible();

    await upload(EXAMPLE);
    await page.getByRole("button", { name: "Use this map" }).click();
    await expect.element(page.getByRole("button", { name: "Replace map" })).toBeVisible();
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
