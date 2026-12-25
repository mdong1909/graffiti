import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { ColorSchemeControl } from "@graffiti/shell/ColorSchemeControl.tsx";
import { openFeedback } from "@graffiti/shell/feedback/client/index.ts";
import { PhoneMenu } from "@graffiti/shell/PhoneMenu.tsx";
import { sidebarItemClasses, SidebarLink } from "@graffiti/shell/Sidebar.tsx";
import { Avatar, Group, NavLink, Text } from "@mantine/core";
import { ChatCenteredTextIcon, SignOutIcon } from "@phosphor-icons/react";

import { getActiveMatch, toHref } from "~/client/url/href";
import { getVisibleTools } from "~/tools/registry";

import { useSession } from "../auth/session";
import { signOut } from "../auth/sign-out";
import { APP_PLACES } from "./app-places";

/** A phone's menu: every tool and place, then what the account menu holds on wider screens. */
export const AppPhoneMenu = () => {
  const { user, team } = useSession();

  const access = team?.access ?? null;
  const name = user.name || user.email;

  return (
    <PhoneMenu
      user={{
        name,
        email: user.email,
        avatar: (
          <Avatar size={32} src={formatAvatarUrl(user.avatarImageId)} alt="">
            {extractInitials(name)}
          </Avatar>
        ),
        href: "/settings",
      }}
      account={(close) => (
        <>
          <Group justify="space-between" px="sm" py={6}>
            <Text size="sm">Theme</Text>
            <ColorSchemeControl aria-label="Theme" />
          </Group>
          <NavLink
            component="button"
            className={sidebarItemClasses.item}
            leftSection={<ChatCenteredTextIcon size={18} />}
            label="Send feedback"
            onClick={() => {
              close();
              openFeedback();
            }}
          />
          <NavLink
            component="button"
            className={sidebarItemClasses.item}
            leftSection={<SignOutIcon size={18} />}
            label="Sign Out"
            onClick={signOut}
          />
        </>
      )}
    >
      {getVisibleTools(access).map(({ href, name: toolName, icon, color }) => (
        <SidebarLink
          key={href}
          href={toHref(href)}
          name={toolName}
          icon={icon}
          color={color}
          expanded
          activeMatch={getActiveMatch(href)}
        />
      ))}
      {APP_PLACES.map(({ href, name: placeName, icon, color }) => (
        <SidebarLink
          key={href}
          href={toHref(href)}
          name={placeName}
          icon={icon}
          color={color}
          expanded
        />
      ))}
    </PhoneMenu>
  );
};
