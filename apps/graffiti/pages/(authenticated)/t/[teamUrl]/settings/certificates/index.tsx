import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { Group } from "@mantine/core";
import { useState } from "react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { CertificatePreferencesForm } from "~/client/settings/certificate-preferences-form";
import type { TCertificatePreferencesFormSchema } from "~/client/settings/certificate-preferences-form";
import { SettingsHeader } from "~/client/settings/settings-header";
import { useCurrentTeam } from "~/client/team/team-provider";
import { useTeamSettings, useUpdateTeamSettings } from "~/client/team/use-team-settings";

import type { Props } from "./index.server";

export default function TeamsSettingsCertificatesPage({ teamUrl, ...page }: Props) {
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

  const onCertificatePreferencesFormSubmit = async (data: TCertificatePreferencesFormSchema) => {
    try {
      setSaveError(null);

      const { includeSigningCertificate, includeAuditLog } = data;

      await updateTeamSettings({
        teamId: team.id,
        data: {
          includeSigningCertificate,
          includeAuditLog,
        },
      });

      saved.flash();
    } catch (error) {
      setSaveError(
        "We were unable to update your certificate preferences at this time, please try again later",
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
        title="Certificates"
        subtitle="Here you can set certificate and audit log preferences for your team."
      />

      <CertificatePreferencesForm
        settings={teamSettings}
        onFormSubmit={onCertificatePreferencesFormSubmit}
      />

      <Group justify="flex-end" mt="sm">
        <ControlNote tone={saveError ? "error" : "positive"}>
          {saveError ?? (saved.isOn && "Your certificate preferences have been updated")}
        </ControlNote>
      </Group>
    </div>
  );
};
