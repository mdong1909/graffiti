import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { Menu, UnstyledButton } from "@mantine/core";
import { CaretUpDownIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { auth } from "void/client";

import { useSession } from "../auth/session";
import { AvatarWithText } from "../ui/avatar-with-text";

import classes from "./account-menu.module.css";

export const AccountMenu = () => {
  const { user, team } = useSession();

  const canManageSite = team !== null && hasPermission(team.currentTeamRole, "site.manage");
  const canManageTeam = team !== null && hasPermission(team.currentTeamRole, "estate.manage");

  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <UnstyledButton data-testid="account-menu" className={classes.trigger}>
          <AvatarWithText
            avatarSrc={formatAvatarUrl(user.avatarImageId)}
            avatarFallback={extractInitials(user.name || user.email)}
            primaryText={user.name || user.email}
            secondaryText={team ? TEAM_MEMBER_ROLE_MAP[team.currentTeamRole] : user.email}
            rightSideComponent={<CaretUpDownIcon size={16} className={classes.triggerChevron} />}
            textSectionClassName={classes.triggerText}
          />
        </UnstyledButton>
      </Menu.Target>

      <Menu.Dropdown>
        {canManageSite && (
          <Menu.Item component={Link} href="/admin">
            Admin panel
          </Menu.Item>
        )}

        {canManageTeam && (
          <Menu.Item component={Link} href="/settings/general">
            Settings
          </Menu.Item>
        )}

        <Menu.Item component={Link} href="/settings/profile">
          Account
        </Menu.Item>

        <Menu.Item onClick={async () => auth.signOut()}>Sign Out</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};
