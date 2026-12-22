import { getTeamSettings } from "@graffiti/lib/server-only/team/get-team-settings";
import { defineHandler } from "void";

import { brandingLogoResponse } from "../../../../../src/server/branding-logo-response";

export const GET = defineHandler(async (c) => {
  const teamId = Number(c.req.param("teamId"));

  if (teamId === 0 || Number.isNaN(teamId)) {
    return c.json({ status: "error", message: "Invalid team ID" }, 400);
  }

  const settings = await getTeamSettings({ teamId });

  return await brandingLogoResponse(c.req.raw, settings);
});
