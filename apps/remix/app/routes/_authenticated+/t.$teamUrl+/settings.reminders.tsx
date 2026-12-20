import { trpc } from '@documenso/trpc/react';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { Loader } from 'lucide-react';

import { ReminderPreferencesForm } from '~/components/forms/reminder-preferences-form';
import type { TReminderPreferencesFormSchema } from '~/components/forms/reminder-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useCurrentTeam } from '~/providers/team';

export default function TeamsSettingsRemindersPage() {
  const team = useCurrentTeam();

  const { toast } = useToast();

  const { data: teamWithSettings, isLoading: isLoadingTeam } = trpc.team.get.useQuery({
    teamReference: team.id,
  });

  const { mutateAsync: updateTeamSettings } = trpc.team.settings.update.useMutation();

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

  if (isLoadingTeam || !teamWithSettings) {
    return (
      <div className="flex items-center justify-center rounded-lg py-32">
        <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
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
          settings={teamWithSettings.teamSettings}
          onFormSubmit={onReminderPreferencesFormSubmit}
        />
      </section>
    </div>
  );
}
