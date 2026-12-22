import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { Group } from "@mantine/core";
import { useState } from "react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { useTeamSettings, useUpdateTeamSettings } from "~/client/team/use-team-settings";
import { EmailPreferencesForm } from "~/components/forms/email-preferences-form";
import type { TEmailPreferencesFormSchema } from "~/components/forms/email-preferences-form";
import { SettingsHeader } from "~/components/general/settings-header";
import { useCurrentTeam } from "~/providers/team";

import type { Props } from "./index.server";

export default function TeamEmailSettingsGeneral({ teamUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamUrl}>
      {(mode) => <PageContent teamUrl={teamUrl} mode={mode} />}
    </AppFatePage>
  );
}

const PageContent = ({ teamUrl, mode }: { teamUrl: string; mode: FatePageMode }) => {
  const saved = useFlash(5000);

  const [saveError, setSaveError] = useState<string | null>(null);

  const team = useCurrentTeam();

  const teamSettings = useTeamSettings(teamUrl, mode);

  const updateTeamSettings = useUpdateTeamSettings();

  const onEmailPreferencesSubmit = async (data: TEmailPreferencesFormSchema) => {
    try {
      setSaveError(null);

      const { emailReplyTo, emailDocumentSettings, includeSenderDetails } = data;

      await updateTeamSettings({
        teamId: team.id,
        data: {
          emailReplyTo,
          emailDocumentSettings,
          includeSenderDetails,
        },
      });

      saved.flash();
    } catch (error) {
      setSaveError(
        "We were unable to update your email preferences at this time, please try again later",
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
        title="Email Preferences"
        subtitle="You can manage your email preferences here."
      />

      <EmailPreferencesForm settings={teamSettings} onFormSubmit={onEmailPreferencesSubmit} />

      <Group justify="flex-end" mt="sm">
        <ControlNote tone={saveError ? "error" : "positive"}>
          {saveError ?? (saved.isOn && "Your email preferences have been updated")}
        </ControlNote>
      </Group>
    </div>
  );
};
