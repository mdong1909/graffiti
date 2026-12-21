import { DEFAULT_MINIMUM_ENVELOPE_ITEM_COUNT, UNLIMITED_PLAN_LIMITS } from '@graffiti/ee/server-only/limits/constants';
import { LimitsProvider } from '@graffiti/ee/server-only/limits/provider/client';
import { useOptionalCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { TrpcProvider } from '@graffiti/trpc/react';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Link, useRouter } from '@void/react';
import type { ReactNode } from 'react';
import { useMemo } from 'react';

import { toHref } from '~/client/href';

import { getLayoutMode } from '../../../../src/client/layout-mode';
import { GenericErrorLayout } from '../../../../src/components/general/generic-error-layout';
import { useOptionalCurrentTeam } from '../../../../src/providers/team';

export default function TeamLayout({ children }: { children: ReactNode }) {
  const team = useOptionalCurrentTeam();
  const organisation = useOptionalCurrentOrganisation();

  const { path } = useRouter();

  const layoutMode = getLayoutMode(path);

  const limits = useMemo(() => {
    if (!organisation) {
      return undefined;
    }

    return {
      quota: UNLIMITED_PLAN_LIMITS,
      remaining: UNLIMITED_PLAN_LIMITS,
      maximumEnvelopeItemCount: DEFAULT_MINIMUM_ENVELOPE_ITEM_COUNT,
      // The content allowances come straight from the organisation's claim, as
      // they are already known on the client.
      maximumEnvelopeContentCount: organisation.organisationClaim.envelopeContentCount,
      maximumEnvelopeContentImageCount: organisation.organisationClaim.envelopeContentImageCount,
    };
  }, [organisation]);

  if (!team) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: {
            heading: 'Team not found',
            subHeading: '404 Team not found',
            message: 'The team you are looking for may have been removed, renamed or may have never existed.',
          },
        }}
        primaryButton={
          <Button asChild>
            <Link
              // VOID-WORKAROUND(route-url-client): `routeUrl` from `void/routes` resolves to `.void/routes.d.ts` in the client because of `tsconfigPaths`, which breaks hydration; use it again once Void fixes that.
              href={organisation ? toHref(`/o/${organisation.url}/settings/teams`) : toHref('/settings/organisations')}
            >
              View teams
            </Link>
          </Button>
        }
      />
    );
  }

  const trpcHeaders = {
    'x-team-Id': team.id.toString(),
  };

  // The key forces a re-render when the team changes, otherwise the page would keep the old team's content.
  return (
    <div key={team.url} className={cn({ 'md:flex md:min-h-0 md:flex-1 md:flex-col': layoutMode === 'settings' })}>
      <TrpcProvider headers={trpcHeaders}>
        <LimitsProvider initialValue={limits} teamId={team.id}>
          {children}
        </LimitsProvider>
      </TrpcProvider>
    </div>
  );
}
