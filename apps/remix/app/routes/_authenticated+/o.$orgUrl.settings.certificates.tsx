import { useCurrentOrganisation } from '@documenso/lib/client-only/providers/organisation';
import { trpc } from '@documenso/trpc/react';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { Loader } from 'lucide-react';

import { CertificatePreferencesForm } from '~/components/forms/certificate-preferences-form';
import type { TCertificatePreferencesFormSchema } from '~/components/forms/certificate-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';

export default function OrganisationSettingsCertificatesPage() {
  const organisation = useCurrentOrganisation();

  const { toast } = useToast();

  const { data: organisationWithSettings, isLoading: isLoadingOrganisation } = trpc.organisation.get.useQuery({
    organisationReference: organisation.url,
  });

  const { mutateAsync: updateOrganisationSettings } = trpc.organisation.settings.update.useMutation();

  const onCertificatePreferencesFormSubmit = async (data: TCertificatePreferencesFormSchema) => {
    try {
      const { includeSigningCertificate, includeAuditLog } = data;

      if (includeSigningCertificate === null || includeAuditLog === null) {
        throw new Error('Should not be possible.');
      }

      await updateOrganisationSettings({
        organisationId: organisation.id,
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
        title="Certificates"
        subtitle="Here you can set certificate and audit log preferences for your organisation. Teams will inherit these settings by default."
      />

      <section>
        <CertificatePreferencesForm
          canInherit={false}
          settings={organisationWithSettings.organisationGlobalSettings}
          onFormSubmit={onCertificatePreferencesFormSubmit}
        />
      </section>
    </div>
  );
}
