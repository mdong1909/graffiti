import { useToast } from '@graffiti/ui/primitives/use-toast';
import type { FatePageMode } from 'void-fate/react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { useTeamSettings, useUpdateTeamSettings } from '~/client/team/use-team-settings';
import { EmailPreferencesForm } from '~/components/forms/email-preferences-form';
import type { TEmailPreferencesFormSchema } from '~/components/forms/email-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useCurrentTeam } from '~/providers/team';

import type { Props } from './index.server';

export default function TeamEmailSettingsGeneral({ teamUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamUrl}>
      {(mode) => <PageContent teamUrl={teamUrl} mode={mode} />}
    </AppFatePage>
  );
}

const PageContent = ({ teamUrl, mode }: { teamUrl: string; mode: FatePageMode }) => {
  const { toast } = useToast();

  const team = useCurrentTeam();

  const teamSettings = useTeamSettings(teamUrl, mode);

  const updateTeamSettings = useUpdateTeamSettings();

  const onEmailPreferencesSubmit = async (data: TEmailPreferencesFormSchema) => {
    try {
      const { emailReplyTo, emailDocumentSettings, includeSenderDetails } = data;

      await updateTeamSettings({
        teamId: team.id,
        data: {
          emailReplyTo,
          // emailReplyToName,
          emailDocumentSettings,
          includeSenderDetails,
        },
      });

      toast({
        title: 'Email preferences updated',
        description: 'Your email preferences have been updated',
      });
    } catch (error) {
      toast({
        title: 'Something went wrong!',
        description: 'We were unable to update your email preferences at this time, please try again later',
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
      <SettingsHeader title="Email Preferences" subtitle="You can manage your email preferences here." />

      <section>
        <EmailPreferencesForm canInherit={true} settings={teamSettings} onFormSubmit={onEmailPreferencesSubmit} />
      </section>
    </div>
  );
};
