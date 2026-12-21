import { OrganisationProvider } from '@graffiti/lib/client-only/providers/organisation';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Link, useParams, useRouter, useShared } from '@void/react';
import type { ReactNode } from 'react';

import { getLayoutMode, shouldHideAppHeader } from '../../src/client/layout-mode';
import { AppBanner } from '../../src/components/general/app-banner';
import { Header } from '../../src/components/general/app-header';
import { GenericErrorLayout } from '../../src/components/general/generic-error-layout';
import { OrganisationQuotaBanner } from '../../src/components/general/organisations/organisation-quota-banner';
import { VerifyEmailBanner } from '../../src/components/general/verify-email-banner';
import { TeamProvider } from '../../src/providers/team';

export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const { banner } = useShared();

  const { user, organisations } = useSession();

  const { path } = useRouter();

  const { teamUrl, orgUrl } = useParams<{ teamUrl?: string; orgUrl?: string }>();

  const layoutMode = getLayoutMode(path);

  const teams = organisations.flatMap((org) => org.teams);

  const extractCurrentOrganisation = () => {
    if (orgUrl) {
      return organisations.find((org) => org.url === orgUrl);
    }

    // Search organisations to find the team since we don't have access to the orgUrl in the URL.
    if (teamUrl) {
      return organisations.find((org) => org.teams.some((team) => team.url === teamUrl));
    }

    return null;
  };

  const currentTeam = teams.find((team) => team.url === teamUrl);
  const currentOrganisation = extractCurrentOrganisation() || null;

  const orgNotFound = orgUrl && !currentOrganisation;
  const teamNotFound = teamUrl && !currentTeam;

  const hideHeader = shouldHideAppHeader(path);

  if (orgNotFound || teamNotFound) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: orgNotFound
            ? {
                heading: 'Organisation not found',
                subHeading: '404 Organisation not found',
                message:
                  'The organisation you are looking for may have been removed, renamed or may have never existed.',
              }
            : {
                heading: 'Team not found',
                subHeading: '404 Team not found',
                message: 'The team you are looking for may have been removed, renamed or may have never existed.',
              },
        }}
        primaryButton={
          <Button asChild>
            <Link href="/">Go home</Link>
          </Button>
        }
      />
    );
  }

  return (
    <OrganisationProvider organisation={currentOrganisation}>
      <TeamProvider team={currentTeam || null}>
        <div className={cn({ 'md:flex md:h-dvh md:flex-col md:overflow-hidden': layoutMode === 'settings' })}>
          <OrganisationQuotaBanner />

          {!user.emailVerified && <VerifyEmailBanner email={user.email} />}

          {banner && !hideHeader && <AppBanner banner={banner} />}

          {!hideHeader && <Header fullWidth={layoutMode === 'settings'} />}

          <main
            className={cn({
              'mt-8 pb-8 md:mt-12 md:pb-12': !hideHeader && layoutMode !== 'settings',
              'md:flex md:min-h-0 md:flex-1 md:flex-col': layoutMode === 'settings',
            })}
          >
            {children}
          </main>
        </div>
      </TeamProvider>
    </OrganisationProvider>
  );
}
