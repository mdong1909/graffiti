import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { SpinnerBox } from '@graffiti/ui/primitives/spinner';
import { useToast } from '@graffiti/ui/primitives/use-toast';

import { AppFatePage } from '~/client/fate/app-fate-page';
import {
  useOrganisationSettings,
  useUpdateOrganisationSettings,
} from '~/client/organisation/use-organisation-settings';
import { EmailPreferencesForm } from '~/components/forms/email-preferences-form';
import type { TEmailPreferencesFormSchema } from '~/components/forms/email-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';

import type { Props } from './index.server';

export default function OrganisationSettingsGeneral({ orgUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={orgUrl}>
      {() => <OrganisationSettingsGeneralContent orgUrl={orgUrl} />}
    </AppFatePage>
  );
}

function OrganisationSettingsGeneralContent({ orgUrl }: { orgUrl: string }) {
  const { toast } = useToast();

  const organisation = useCurrentOrganisation();

  const { settings } = useOrganisationSettings(orgUrl);

  const updateOrganisationSettings = useUpdateOrganisationSettings();

  const onEmailPreferencesSubmit = async (data: TEmailPreferencesFormSchema) => {
    try {
      const { emailReplyTo, emailDocumentSettings, includeSenderDetails } = data;

      await updateOrganisationSettings({
        organisationId: organisation.id,
        data: {
          emailReplyTo: emailReplyTo || null,
          // emailReplyToName,
          emailDocumentSettings: emailDocumentSettings ?? undefined,
          includeSenderDetails: includeSenderDetails ?? undefined,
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

  if (!settings) {
    return <SpinnerBox />;
  }

  return (
    <div>
      <SettingsHeader title="Email Preferences" subtitle="You can manage your email preferences here." />

      <section>
        <EmailPreferencesForm canInherit={false} settings={settings} onFormSubmit={onEmailPreferencesSubmit} />
      </section>
    </div>
  );
}
