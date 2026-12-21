import { useToast } from '@graffiti/ui/primitives/use-toast';
import type { FatePageMode } from 'void-fate/react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { useTeamSettings, useUpdateTeamSettings } from '~/client/team/use-team-settings';
import { ReminderPreferencesForm } from '~/components/forms/reminder-preferences-form';
import type { TReminderPreferencesFormSchema } from '~/components/forms/reminder-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useCurrentTeam } from '~/providers/team';

import type { Props } from './index.server';

export default function TeamsSettingsRemindersPage({ teamUrl, ...page }: Props) {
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

  const onReminderPreferencesFormSubmit = async (data: TReminderPreferencesFormSchema) => {
    try {
      const { envelopeExpirationPeriod, reminderSettings } = data;

      await updateTeamSettings({
        teamId: team.id,
        data: {
          envelopeExpirationPeriod,
          reminderSettings,
        },
      });

      toast({
        title: 'Reminder preferences updated',
        description: 'Your reminder preferences have been updated',
      });
    } catch (error) {
      toast({
        title: 'Something went wrong!',
        description: 'We were unable to update your reminder preferences at this time, please try again later',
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
        title="Reminders"
        subtitle="Here you can set expiration and signing reminder preferences for your team."
      />

      <section>
        <ReminderPreferencesForm
          canInherit={true}
          settings={teamSettings}
          onFormSubmit={onReminderPreferencesFormSubmit}
        />
      </section>
    </div>
  );
};
