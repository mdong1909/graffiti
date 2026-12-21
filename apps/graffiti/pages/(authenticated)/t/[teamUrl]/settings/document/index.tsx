import { DocumentSignatureType } from '@graffiti/lib/constants/document';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import type { FatePageMode } from 'void-fate/react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { useTeamSettings, useUpdateTeamSettings } from '~/client/team/use-team-settings';
import { DocumentPreferencesForm } from '~/components/forms/document-preferences-form';
import type { TDocumentPreferencesFormSchema } from '~/components/forms/document-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useCurrentTeam } from '~/providers/team';

import type { Props } from './index.server';

export default function TeamsSettingsPage({ teamUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamUrl}>
      {(mode) => <PageContent teamUrl={teamUrl} mode={mode} />}
    </AppFatePage>
  );
}

const PageContent = ({ teamUrl, mode }: { teamUrl: string; mode: FatePageMode }) => {
  const team = useCurrentTeam();

  const { toast } = useToast();

  const teamSettings = useTeamSettings(teamUrl, mode);

  const updateTeamSettings = useUpdateTeamSettings();

  const onDocumentPreferencesSubmit = async (data: TDocumentPreferencesFormSchema) => {
    try {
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
          ...(signatureTypes.length === 0
            ? {
                typedSignatureEnabled: null,
                uploadSignatureEnabled: null,
                drawSignatureEnabled: null,
              }
            : {
                typedSignatureEnabled: signatureTypes.includes(DocumentSignatureType.TYPE),
                uploadSignatureEnabled: signatureTypes.includes(DocumentSignatureType.UPLOAD),
                drawSignatureEnabled: signatureTypes.includes(DocumentSignatureType.DRAW),
              }),
          delegateDocumentOwnership,
          allowDocumentRejection,
        },
      });

      toast({
        title: 'Document preferences updated',
        description: 'Your document preferences have been updated',
      });
    } catch (error) {
      toast({
        title: 'Something went wrong!',
        description: 'We were unable to update your document preferences at this time, please try again later',
        variant: 'destructive',
      });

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

      <section>
        <DocumentPreferencesForm canInherit={true} settings={teamSettings} onFormSubmit={onDocumentPreferencesSubmit} />
      </section>
    </div>
  );
};
