import { useToast } from '@graffiti/ui/primitives/use-toast';
import type { FatePageMode } from 'void-fate/react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { useTeamSettings, useUpdateTeamSettings } from '~/client/team/use-team-settings';
import { CertificatePreferencesForm } from '~/components/forms/certificate-preferences-form';
import type { TCertificatePreferencesFormSchema } from '~/components/forms/certificate-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useCurrentTeam } from '~/providers/team';

import type { Props } from './index.server';

export default function TeamsSettingsCertificatesPage({ teamUrl, ...page }: Props) {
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

  const onCertificatePreferencesFormSubmit = async (data: TCertificatePreferencesFormSchema) => {
    try {
      const { includeSigningCertificate, includeAuditLog } = data;

      await updateTeamSettings({
        teamId: team.id,
        data: {
          includeSigningCertificate,
          includeAuditLog,
        },
      });

      toast({
        title: 'Certificate preferences updated',
        description: 'Your certificate preferences have been updated',
      });
    } catch (error) {
      toast({
        title: 'Something went wrong!',
        description: 'We were unable to update your certificate preferences at this time, please try again later',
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
        title="Certificates"
        subtitle="Here you can set certificate and audit log preferences for your team."
      />

      <section>
        <CertificatePreferencesForm
          canInherit={true}
          settings={teamSettings}
          onFormSubmit={onCertificatePreferencesFormSubmit}
        />
      </section>
    </div>
  );
};
