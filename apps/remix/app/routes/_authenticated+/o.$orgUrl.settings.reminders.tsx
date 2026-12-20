import { useCurrentOrganisation } from '@documenso/lib/client-only/providers/organisation';
import { trpc } from '@documenso/trpc/react';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { Loader } from 'lucide-react';

import { ReminderPreferencesForm } from '~/components/forms/reminder-preferences-form';
import type { TReminderPreferencesFormSchema } from '~/components/forms/reminder-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';

export default function OrganisationSettingsRemindersPage() {
  const organisation = useCurrentOrganisation();

  const { toast } = useToast();

  const { data: organisationWithSettings, isLoading: isLoadingOrganisation } = trpc.organisation.get.useQuery({
    organisationReference: organisation.url,
  });

  const { mutateAsync: updateOrganisationSettings } = trpc.organisation.settings.update.useMutation();

  const onReminderPreferencesFormSubmit = async (data: TReminderPreferencesFormSchema) => {
    try {
      const { envelopeExpirationPeriod, reminderSettings } = data;

      await updateOrganisationSettings({
        organisationId: organisation.id,
        data: {
          envelopeExpirationPeriod: envelopeExpirationPeriod ?? undefined,
          reminderSettings: reminderSettings ?? undefined,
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

  if (isLoadingOrganisation || !organisationWithSettings) {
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
        subtitle="Here you can set expiration and signing reminder preferences for your organisation. Teams will inherit these settings by default."
      />

      <section>
        <ReminderPreferencesForm
          canInherit={false}
          settings={organisationWithSettings.organisationGlobalSettings}
          onFormSubmit={onReminderPreferencesFormSubmit}
        />
      </section>
    </div>
  );
}
