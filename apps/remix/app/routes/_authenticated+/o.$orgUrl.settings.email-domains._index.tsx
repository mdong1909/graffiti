import { useCurrentOrganisation } from '@documenso/lib/client-only/providers/organisation';
import { Alert, AlertDescription, AlertTitle } from '@documenso/ui/primitives/alert';

import { OrganisationEmailDomainCreateDialog } from '~/components/dialogs/organisation-email-domain-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { OrganisationEmailDomainsDataTable } from '~/components/tables/organisation-email-domains-table';
import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags('Email Domains');
}

export default function OrganisationSettingsEmailDomains() {
  const organisation = useCurrentOrganisation();

  const isEmailDomainsEnabled = organisation.organisationClaim.flags.emailDomains;

  return (
    <div>
      <SettingsHeader hideDivider title="Email Domains" subtitle="Here you can add email domains to your organisation.">
        {isEmailDomainsEnabled && <OrganisationEmailDomainCreateDialog />}
      </SettingsHeader>

      {isEmailDomainsEnabled ? (
        <section>
          <OrganisationEmailDomainsDataTable />
        </section>
      ) : (
        <Alert className="mt-8 p-6" variant="neutral">
          <AlertTitle>Email Domains</AlertTitle>

          <AlertDescription>Email domains are not enabled for this organisation.</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
