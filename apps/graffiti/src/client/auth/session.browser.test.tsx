import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";
import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SESSION, TEAM } from "../../tools/esignature/testing/draw-editor";
import { SessionProvider, useSession } from "./session";

const CurrentTeam = () => {
  const { team, refreshSession } = useSession();
  const [refreshes, setRefreshes] = useState(0);

  return (
    <>
      <p>Team: {team?.name ?? "none"}</p>
      <p>Refreshes: {refreshes}</p>
      <button
        type="button"
        onClick={async () => {
          await refreshSession();
          setRefreshes((count) => count + 1);
        }}
      >
        Refresh
      </button>
    </>
  );
};

const refreshWith = async (loadTeam: () => Promise<TeamSession | null>) => {
  const session = { ...SESSION, team: TEAM };

  renderInBrowser(
    <SessionProvider
      initialSession={session}
      loadSession={async () => session}
      loadTeam={loadTeam}
      pathname="/"
    >
      <CurrentTeam />
    </SessionProvider>,
  );

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect.element(page.getByText("Refreshes: 1")).toBeVisible();
};

describe("SessionProvider", () => {
  // Without a team every tool's page is closed, and shows a 404.
  it.each([
    ["the request was dropped, in WebKit's words", new TypeError("Load failed")],
    ["the server refused or failed", new Error("Too many requests")],
  ])("keeps the team when %s", async (_reason, error) => {
    await refreshWith(async () => await Promise.reject(error));

    await expect.element(page.getByText(`Team: ${TEAM.name}`)).toBeVisible();
  });

  it("drops the team when the server answers that the person has none", async () => {
    await refreshWith(async () => null);

    await expect.element(page.getByText("Team: none")).toBeVisible();
  });
});
