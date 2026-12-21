import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { DocumentSignatureType } from '@graffiti/lib/constants/document';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Loader } from 'lucide-react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import {
  useOrganisationSettings,
  useUpdateOrganisationSettings,
} from '~/client/organisation/use-organisation-settings';
import { DocumentPreferencesForm } from '~/components/forms/document-preferences-form';
import type { TDocumentPreferencesFormSchema } from '~/components/forms/document-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';

import type { Props } from './index.server';

export default function OrganisationSettingsDocumentPage({ orgUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={orgUrl}>
      {() => <OrganisationSettingsDocumentPageContent orgUrl={orgUrl} />}
    </AppFatePage>
  );
}

function OrganisationSettingsDocumentPageContent({ orgUrl }: { orgUrl: string }) {
  const organisation = useCurrentOrganisation();

  const { toast } = useToast();

  const { settings } = useOrganisationSettings(orgUrl);

  const updateOrganisationSettings = useUpdateOrganisationSettings();

  const onDocumentPreferencesFormSubmit = async (data: TDocumentPreferencesFormSchema) => {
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

      if (
        documentVisibility === null ||
        documentDateFormat === null ||
        allowDocumentRejection === null ||
        aiFeaturesEnabled === null
      ) {
        throw new Error('Should not be possible.');
      }

      await updateOrganisationSettings({
        organisationId: organisation.id,
        data: {
          documentVisibility,
          documentTimezone,
          documentDateFormat,
          defaultRecipients,
          typedSignatureEnabled: signatureTypes.includes(DocumentSignatureType.TYPE),
          uploadSignatureEnabled: signatureTypes.includes(DocumentSignatureType.UPLOAD),
          drawSignatureEnabled: signatureTypes.includes(DocumentSignatureType.DRAW),
          delegateDocumentOwnership,
          allowDocumentRejection,
          aiFeaturesEnabled,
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

  if (!settings) {
    return (
      <div className="flex items-center justify-center rounded-lg py-32">
        <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const settingsHeaderText = 'Document Preferences';
  const settingsHeaderSubtitle =
    'Here you can set document preferences for your organisation. Teams will inherit these settings by default.';

  return (
    <div>
      <SettingsHeader title={settingsHeaderText} subtitle={settingsHeaderSubtitle} />

      <section>
        <DocumentPreferencesForm
          canInherit={false}
          settings={settings}
          onFormSubmit={onDocumentPreferencesFormSubmit}
        />
      </section>
    </div>
  );
}
