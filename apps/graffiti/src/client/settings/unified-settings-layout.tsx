import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import {
  findActiveSettingsNav,
  getSettingsNavCrumbs,
  getSettingsNavGroups,
  getSettingsScope,
} from "@graffiti/shared/utils/settings-nav.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { Link, useRouter } from "@void/react";
import type { ReactNode } from "react";
import { match } from "ts-pattern";

import { GenericErrorLayout } from "~/client/layouts/generic-error-layout";
import { useOptionalCurrentTeam } from "~/client/team/team-provider";

import { SettingsLayout } from "./settings-layout";
import { SettingsScopeBreadcrumb } from "./settings-scope-breadcrumb";
import { UnifiedSettingsSidebarMobile } from "./unified-settings-sidebar-mobile";

export const UnifiedSettingsLayout = ({ children }: { children: ReactNode }) => {
  const pathname = useRouter().path;
  const activeScope = getSettingsScope(pathname);

  const team = useOptionalCurrentTeam();

  const groups = getSettingsNavGroups({
    role: team?.currentTeamRole ?? null,
  });

  const canManageCurrentTeam =
    team !== null && hasPermission(team.currentTeamRole, "estate.manage");

  // Account pages are available to every user. The team scope requires the manage permission.
  const isAuthorised = match(activeScope)
    .with("account", () => true)
    .with("team", () => canManageCurrentTeam)
    .exhaustive();

  if (!isAuthorised) {
    return (
      <GenericErrorLayout
        errorCode={401}
        errorCodeMap={{
          401: {
            heading: "Unauthorized",
            subHeading: "401 Unauthorized",
            message: "You are not authorized to access this page.",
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
    .with("account", () => "Account")
    .with("team", () => team?.name ?? "")
    .exhaustive();

  const activeNav = findActiveSettingsNav(
    [groups.team, groups.account].filter((group) => group !== null),
    pathname,
  );

  const activeItem = activeNav?.item ?? null;

  const crumbs = getSettingsNavCrumbs(activeNav).map((label) => label);

  return (
    <SettingsLayout
      data-testid="unified-settings-sidebar"
      groups={[
        ...(groups.team
          ? [
              {
                heading: "Team settings",
                items: groups.team.items,
                scope: groups.team.scope,
              },
            ]
          : []),
        {
          heading: "Account settings",
          items: groups.account.items,
          scope: groups.account.scope,
        },
      ]}
      activeItem={activeItem}
      mobileSidebar={
        <UnifiedSettingsSidebarMobile
          groups={groups}
          activeItem={activeItem}
          activeScope={activeScope}
        />
      }
    >
      <SettingsScopeBreadcrumb scope={activeScope} scopeName={scopeName} crumbs={crumbs} />
      {children}
    </SettingsLayout>
  );
};
