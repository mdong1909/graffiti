import { DocumentSignatureType } from "@graffiti/shared/constants/document.ts";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { Group } from "@mantine/core";
import { useState } from "react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { DocumentPreferencesForm } from "~/client/settings/document-preferences-form";
import type { TDocumentPreferencesFormSchema } from "~/client/settings/document-preferences-form";
import { SettingsHeader } from "~/client/settings/settings-header";
import { useCurrentTeam } from "~/client/team/team-provider";
import { useTeamSettings, useUpdateTeamSettings } from "~/client/team/use-team-settings";

import type { Props } from "./index.server";

export default function TeamsSettingsPage({ teamUrl, ...page }: Props) {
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

  const onDocumentPreferencesSubmit = async (data: TDocumentPreferencesFormSchema) => {
    try {
      setSaveError(null);

      const {
        documentVisibility,
        documentTimezone,
        documentDateFormat,
        signatureTypes,
        defaultRecipients,
        delegateDocumentOwnership,
        allowDocumentRejection,
        aiFeaturesEnabled,
      } = data;

      await updateTeamSettings({
        teamId: team.id,
        data: {
          documentVisibility,
          documentTimezone,
          documentDateFormat,
          defaultRecipients,
          aiFeaturesEnabled,
          typedSignatureEnabled: signatureTypes.includes(DocumentSignatureType.TYPE),
          uploadSignatureEnabled: signatureTypes.includes(DocumentSignatureType.UPLOAD),
          drawSignatureEnabled: signatureTypes.includes(DocumentSignatureType.DRAW),
          delegateDocumentOwnership,
          allowDocumentRejection,
        },
      });

      saved.flash();
    } catch (error) {
      setSaveError(
        "We were unable to update your document preferences at this time, please try again later",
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
        title="Document Preferences"
        subtitle="Here you can set preferences and defaults for your team."
      />

      <DocumentPreferencesForm settings={teamSettings} onFormSubmit={onDocumentPreferencesSubmit} />

      <Group justify="flex-end" mt="sm">
        <ControlNote tone={saveError ? "error" : "positive"}>
          {saveError ?? (saved.isOn && "Your document preferences have been updated")}
        </ControlNote>
      </Group>
    </div>
  );
};
