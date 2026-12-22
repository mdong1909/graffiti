import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { Group } from "@mantine/core";
import { useState } from "react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { ReminderPreferencesForm } from "~/client/settings/reminder-preferences-form";
import type { TReminderPreferencesFormSchema } from "~/client/settings/reminder-preferences-form";
import { SettingsHeader } from "~/client/settings/settings-header";
import { useCurrentTeam } from "~/client/team/team-provider";
import { useTeamSettings, useUpdateTeamSettings } from "~/client/team/use-team-settings";

import type { Props } from "./index.server";

export default function TeamsSettingsRemindersPage({ teamUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamUrl}>
      {(mode) => <PageContent teamUrl={teamUrl} mode={mode} />}
    </AppFatePage>
  );
}

const PageContent = ({ teamUrl, mode }: { teamUrl: string; mode: FatePageMode }) => {
  const team = useCurrentTeam();

  const saved = useFlash(5000);

  const [saveError, setSaveError] = useState<string | null>(null);

  const teamSettings = useTeamSettings(teamUrl, mode);

  const updateTeamSettings = useUpdateTeamSettings();

  const onReminderPreferencesFormSubmit = async (data: TReminderPreferencesFormSchema) => {
    try {
      setSaveError(null);

      const { envelopeExpirationPeriod, reminderSettings } = data;

      await updateTeamSettings({
        teamId: team.id,
        data: {
          envelopeExpirationPeriod,
          reminderSettings,
        },
      });

      saved.flash();
    } catch (error) {
      setSaveError(
        "We were unable to update your reminder preferences at this time, please try again later",
      );

      throw error;
    }
  };

  if (!teamSettings) {
    return null;
  }

  return (
    <div>
      <SettingsHeader
        title="Reminders"
        subtitle="Here you can set expiration and signing reminder preferences for your team."
      />

      <ReminderPreferencesForm
        settings={teamSettings}
        onFormSubmit={onReminderPreferencesFormSubmit}
      />

      <Group justify="flex-end" mt="sm">
        <ControlNote tone={saveError ? "error" : "positive"}>
          {saveError ?? (saved.isOn && "Your reminder preferences have been updated")}
        </ControlNote>
      </Group>
    </div>
  );
};
