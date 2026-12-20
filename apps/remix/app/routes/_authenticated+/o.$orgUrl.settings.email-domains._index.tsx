import { useCurrentOrganisation } from '@documenso/lib/client-only/providers/organisation';
import { Alert, AlertDescription, AlertTitle } from '@documenso/ui/primitives/alert';
import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';

import { OrganisationEmailDomainCreateDialog } from '~/components/dialogs/organisation-email-domain-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { OrganisationEmailDomainsDataTable } from '~/components/tables/organisation-email-domains-table';
import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags(msg`Email Domains`);
}

export default function OrganisationSettingsEmailDomains() {
  const { t } = useLingui();

  const organisation = useCurrentOrganisation();

  const isEmailDomainsEnabled = organisation.organisationClaim.flags.emailDomains;

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={t`Email Domains`}
        subtitle={t`Here you can add email domains to your organisation.`}
      >
        {isEmailDomainsEnabled && <OrganisationEmailDomainCreateDialog />}
      </SettingsHeader>

      {isEmailDomainsEnabled ? (
        <section>
          <OrganisationEmailDomainsDataTable />
        </section>
      ) : (
        <Alert className="mt-8 p-6" variant="neutral">
          <AlertTitle>
            <Trans>Email Domains</Trans>
          </AlertTitle>

          <AlertDescription>
            <Trans>Email domains are not enabled for this organisation.</Trans>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
