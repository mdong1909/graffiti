import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { Avatar, Group, Menu, Text, UnstyledButton } from "@mantine/core";
import { CaretUpDownIcon, SignOutIcon, UserIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { auth } from "void/client";

import { useSession } from "../auth/session";
import { ThemeSwitcher } from "./theme-switcher";

import classes from "./account-menu.module.css";

export const AccountMenu = () => {
  const { user, team } = useSession();

  const name = user.name || user.email;

  return (
    <Menu position="bottom-end" width={236}>
      <Menu.Target>
        <UnstyledButton
          data-testid="account-menu"
          className={classes.trigger}
          aria-label={`Account menu (${name})`}
        >
          <Avatar size={32} src={formatAvatarUrl(user.avatarImageId)}>
            {extractInitials(name)}
          </Avatar>

          <span className={classes.text}>
            <Text span size="sm" lh={1.3} truncate>
              {name}
            </Text>
            <Text span size="xs" lh={1.3} c="dimmed" truncate>
              {team ? TEAM_MEMBER_ROLE_MAP[team.currentTeamRole] : user.email}
            </Text>
          </span>

          <CaretUpDownIcon size={16} className={classes.caret} />
        </UnstyledButton>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Item component={Link} href="/settings/profile" leftSection={<UserIcon size={14} />}>
          Account
        </Menu.Item>

        <Group justify="space-between" px="sm" py={6}>
          <Text size="sm">Theme</Text>
          <ThemeSwitcher />
        </Group>

        <Menu.Divider />

        <Menu.Item leftSection={<SignOutIcon size={14} />} onClick={async () => auth.signOut()}>
          Sign Out
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};
