import type { TUpdateTeamSettingsRequest } from "@graffiti/lib/types/team/update-team-settings.types";
import { useMemo } from "react";
import { useFateClient, useView } from "react-fate";
import type { FatePageMode } from "void-fate/react";
import { usePageRequest } from "void-fate/react";

import { unwrapMutation } from "../fate/unwrap-mutation";
import {
  readTeamSettings,
  TeamSettingsView,
  teamSettingsRequest,
  UpdatedTeamSettingsView,
} from "./views";

/**
 * The team's own settings for a team settings page, or null when the team cannot be read. The settings keep their
 * identity until the saved text changes, so forms do not reset on every render.
 */
export const useTeamSettings = (teamUrl: string, mode: FatePageMode) => {
  const { team: teamRef } = usePageRequest(teamSettingsRequest(teamUrl), { mode });
  const team = useView(TeamSettingsView, teamRef);
  const teamSettings = team?.teamSettings;

  return useMemo(
    () => (teamSettings === undefined ? null : readTeamSettings(teamSettings)),
    [teamSettings],
  );
};

/**
 * Saves team settings. The answer carries the team's new settings, which updates every page showing them.
 */
export const useUpdateTeamSettings = () => {
  const fate = useFateClient();

  return async (input: TUpdateTeamSettingsRequest) =>
    await unwrapMutation(
      fate.mutations.team.updateSettings({
        input,
        view: UpdatedTeamSettingsView,
      }),
    );
};
