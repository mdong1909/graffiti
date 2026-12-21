import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Loader } from 'lucide-react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import {
  useOrganisationSettings,
  useUpdateOrganisationSettings,
} from '~/client/organisation/use-organisation-settings';
import { ReminderPreferencesForm } from '~/components/forms/reminder-preferences-form';
import type { TReminderPreferencesFormSchema } from '~/components/forms/reminder-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';

import type { Props } from './index.server';

export default function OrganisationSettingsRemindersPage({ orgUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={orgUrl}>
      {() => <OrganisationSettingsRemindersPageContent orgUrl={orgUrl} />}
    </AppFatePage>
  );
}

function OrganisationSettingsRemindersPageContent({ orgUrl }: { orgUrl: string }) {
  const organisation = useCurrentOrganisation();

  const { toast } = useToast();

  const { settings } = useOrganisationSettings(orgUrl);

  const updateOrganisationSettings = useUpdateOrganisationSettings();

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

  if (!settings) {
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
          settings={settings}
          onFormSubmit={onReminderPreferencesFormSubmit}
        />
      </section>
    </div>
  );
}
