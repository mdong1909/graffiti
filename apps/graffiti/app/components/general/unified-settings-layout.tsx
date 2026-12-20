import { useOptionalCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { canExecuteOrganisationAction } from '@graffiti/lib/utils/organisations';
import { findActiveSettingsNav, getSettingsNavCrumbs, getSettingsNavGroups } from '@graffiti/lib/utils/settings-nav';
import type { UnifiedSettingsScope } from '@graffiti/lib/utils/settings-nav';
import { canExecuteTeamAction } from '@graffiti/lib/utils/teams';
import { Button } from '@graffiti/ui/primitives/button';
import { Link, useRouter } from '@void/react';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { match } from 'ts-pattern';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { useOptionalCurrentTeam } from '~/providers/team';
import { SettingsLayoutShell } from './settings-layout-shell';
import { SettingsScopeBreadcrumb } from './settings-scope-breadcrumb';
import { UnifiedSettingsSidebar } from './unified-settings-sidebar';
import { UnifiedSettingsSidebarMobile } from './unified-settings-sidebar-mobile';

export type UnifiedSettingsLayoutProps = {
  activeScope: UnifiedSettingsScope;

  /**
   * The team the user last worked in, read from the `preferred-team-url` cookie by the
   * layout's loader. Used to keep the sidebar's team switcher stable at organisation and
   * account scope, where the URL carries no team.
   */
  preferredTeamUrl?: string | null;

  children: ReactNode;
};

export const UnifiedSettingsLayout = ({
  activeScope,
  preferredTeamUrl = null,
  children,
}: UnifiedSettingsLayoutProps) => {
  const { organisations } = useSession();
  const pathname = useRouter().path;

  const currentOrganisation = useOptionalCurrentOrganisation();
  const team = useOptionalCurrentTeam();

  // An organisation is worth showing in the sidebar if it has settings the user can reach —
  // either the organisation's own, or those of a team inside it.
  const hasReachableSettings = (org: (typeof organisations)[number]) =>
    canExecuteOrganisationAction('MANAGE_ORGANISATION', org.currentOrganisationRole) ||
    org.teams.some((t) => canExecuteTeamAction('MANAGE_TEAM', t.currentTeamRole));

  const organisation =
    currentOrganisation ??
    organisations.find((org) => org.teams.some((t) => t.url === preferredTeamUrl) && hasReachableSettings(org)) ??
    organisations.find(hasReachableSettings) ??
    null;

  const manageableTeams = organisation?.teams.filter((t) => canExecuteTeamAction('MANAGE_TEAM', t.currentTeamRole));

  const teamForSidebar =
    team ?? manageableTeams?.find((t) => t.url === preferredTeamUrl) ?? manageableTeams?.[0] ?? null;

  const sidebarTeamUrl = teamForSidebar?.url ?? null;

  // Sync the selected team URL in the sidebar into the preferred team URL cookie.
  useEffect(() => {
    if (!sidebarTeamUrl) {
      return;
    }

    const body = new FormData();

    body.append('teamUrl', sidebarTeamUrl);

    void fetch('/api/preferred-team', { method: 'POST', body });
  }, [sidebarTeamUrl]);

  const groups = getSettingsNavGroups({
    organisation: organisation
      ? {
          url: organisation.url,
          currentOrganisationRole: organisation.currentOrganisationRole,
          organisationClaim: organisation.organisationClaim,
        }
      : null,
    team: teamForSidebar ? { url: teamForSidebar.url, currentTeamRole: teamForSidebar.currentTeamRole } : null,
  });

  const canManageOrg =
    organisation !== null && canExecuteOrganisationAction('MANAGE_ORGANISATION', organisation.currentOrganisationRole);

  // Must be derived from the team in the URL context, NOT from `teamForSidebar` — the
  // latter falls back to any manageable team in the org, which would let a team manager
  // through the organisation-scope guard (and `useOptionalCurrentTeam()` resolves for any
  // member regardless of role, which would let a plain member through the team guard).
  const canManageCurrentTeam = team !== null && canExecuteTeamAction('MANAGE_TEAM', team.currentTeamRole);

  // Account pages are available to every user. The organisation and team scopes each
  // require the manage permission for THAT scope — they are not interchangeable.
  const isAuthorised = match(activeScope)
    .with('account', () => true)
    .with('organisation', () => canManageOrg)
    .with('team', () => canManageCurrentTeam)
    .exhaustive();

  if (!isAuthorised) {
    return (
      <GenericErrorLayout
        errorCode={401}
        errorCodeMap={{
          401: {
            heading: 'Unauthorized',
            subHeading: '401 Unauthorized',
            message: 'You are not authorized to access this page.',
          },
        }}
        primaryButton={
          <Button asChild>
            <Link href="/settings/profile">Go to your settings</Link>
          </Button>
        }
        secondaryButton={null}
      />
    );
  }

  const scopeName = match(activeScope)
    .with('account', () => 'Account')
    .with('organisation', () => organisation?.name ?? '')
    .with('team', () => team?.name ?? organisation?.name ?? '')
    .exhaustive();

  const activeNav = findActiveSettingsNav(
    [groups.organisation, groups.team, groups.account].filter((group) => group !== null),
    pathname,
  );

  const activeItem = activeNav?.item ?? null;

  const crumbs = getSettingsNavCrumbs(activeNav).map((label) => label);

  return (
    <SettingsLayoutShell
      sidebar={
        <UnifiedSettingsSidebar
          groups={groups}
          activeItem={activeItem}
          currentOrgUrl={organisation?.url ?? null}
          currentTeamUrl={teamForSidebar?.url ?? null}
        />
      }
      mobileSidebar={
        <UnifiedSettingsSidebarMobile
          groups={groups}
          activeItem={activeItem}
          activeScope={activeScope}
          currentOrgUrl={organisation?.url ?? null}
          currentTeamUrl={teamForSidebar?.url ?? null}
        />
      }
    >
      <SettingsScopeBreadcrumb scope={activeScope} scopeName={scopeName} crumbs={crumbs} />
      {children}
    </SettingsLayoutShell>
  );
};
