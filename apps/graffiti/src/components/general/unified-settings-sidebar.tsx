import type { SettingsNavGroups, SettingsNavItem } from '@graffiti/lib/utils/settings-nav';

import { SettingsSidebar, SettingsSidebarGroup } from './settings-sidebar';
import { SettingsTeamSwitcher } from './settings-team-switcher';

export type UnifiedSettingsSidebarProps = {
  groups: SettingsNavGroups;
  activeItem: SettingsNavItem | null;
  currentTeamUrl: string | null;
};

export const UnifiedSettingsSidebar = ({ groups, activeItem, currentTeamUrl }: UnifiedSettingsSidebarProps) => {
  return (
    <SettingsSidebar data-testid="unified-settings-sidebar">
      {groups.team && (
        <SettingsSidebarGroup
          heading="Team Settings"
          switcher={<SettingsTeamSwitcher currentTeamUrl={currentTeamUrl} />}
          items={groups.team.items}
          activeItem={activeItem}
          scope={groups.team.scope}
        />
      )}

      <SettingsSidebarGroup
        heading="Account Settings"
        items={groups.account.items}
        activeItem={activeItem}
        scope={groups.account.scope}
      />
    </SettingsSidebar>
  );
};
