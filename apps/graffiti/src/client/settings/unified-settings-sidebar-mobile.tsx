import type {
  SettingsNavGroups,
  SettingsNavItem,
  UnifiedSettingsScope,
} from "@graffiti/shared/utils/settings-nav.ts";
import { Stack } from "@mantine/core";
import { useRouter } from "@void/react";
import { useMemo } from "react";

import { toHref } from "~/client/url/href";

import { SettingsSidebarMobile, SettingsSidebarMobileHeading } from "./settings-sidebar-mobile";
import { SettingsTeamSwitcher } from "./settings-team-switcher";

import classes from "./unified-settings-sidebar-mobile.module.css";

export type UnifiedSettingsSidebarMobileProps = {
  groups: SettingsNavGroups;
  activeItem: SettingsNavItem | null;
  activeScope: UnifiedSettingsScope;
  currentTeamUrl: string | null;
};

export const UnifiedSettingsSidebarMobile = ({
  groups,
  activeItem,
  activeScope,
  currentTeamUrl,
}: UnifiedSettingsSidebarMobileProps) => {
  const router = useRouter();

  const visibleScopes = useMemo<Array<UnifiedSettingsScope>>(() => {
    const scopes: Array<UnifiedSettingsScope> = [];
    if (groups.team) {
      scopes.push("team");
    }
    scopes.push("account");
    return scopes;
  }, [groups]);

  // Falls back to the Account group rather than rendering nothing — an empty scope group
  // would leave the mobile viewport with no settings navigation at all.
  const activeGroup = (activeScope === "team" ? groups.team : null) ?? groups.account;

  const handleScopeChange = (scope: UnifiedSettingsScope) => {
    if (scope === activeScope) {
      return;
    }
    if (scope === "team" && groups.team) {
      void router.visit(toHref(groups.team.items[0].path));
    } else if (scope === "account") {
      void router.visit(toHref(groups.account.items[0].path));
    }
  };

  const heading =
    visibleScopes.length > 1 ? (
      <div className={classes.tabs} role="tablist">
        {visibleScopes.map((scope) => {
          const isActive = scope === activeScope;

          return (
            <button
              key={scope}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleScopeChange(scope)}
              className={classes.tab}
              data-scope={scope}
              data-active={isActive}
              data-testid={`unified-settings-mobile-tab-${scope}`}
            >
              {scope === "team" && <>Team</>}
              {scope === "account" && <>Account</>}
            </button>
          );
        })}
      </div>
    ) : (
      <SettingsSidebarMobileHeading>
        {activeScope === "team" && <>Team</>}
        {activeScope === "account" && <>Account</>}
      </SettingsSidebarMobileHeading>
    );

  return (
    <SettingsSidebarMobile
      data-testid="unified-settings-sidebar-mobile"
      heading={heading}
      groups={[activeGroup]}
      activeItem={activeItem}
    >
      {activeScope === "team" && (
        <Stack gap="xs" px="md">
          <SettingsTeamSwitcher currentTeamUrl={currentTeamUrl} />
        </Stack>
      )}
    </SettingsSidebarMobile>
  );
};
