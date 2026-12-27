import { usePhone } from "@graffiti/client/phone.ts";
import { AccountMenu } from "@graffiti/shell/AccountMenu.tsx";
import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { useShownUrl } from "@graffiti/shell/navigation.ts";
import { PhoneMenu } from "@graffiti/shell/PhoneMenu.tsx";
import { Sidebar, SidebarLink } from "@graffiti/shell/Sidebar.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { Menu, UnstyledButton } from "@mantine/core";
import {
  ChatCenteredTextIcon,
  FolderIcon,
  GearSixIcon,
  HouseIcon,
  SignOutIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useState } from "react";
import type { MouseEvent, ReactNode } from "react";

import { EstateBell } from "../../feed/parts/estate-bell";
import type { EstateFile } from "./estate-files";
import { EstateSearch } from "./estate-search";
import type { Place } from "./files-view";

import classes from "./estate-shell.module.css";

type EstateShellProps = {
  /** What's in the search box. */
  words: string;
  onWordsChange: (words: string) => void;
  find: (words: string) => ReadonlyArray<EstateFile>;
  /** Shows everything the words find. */
  onSearch: (words: string) => void;
  onOpen: (id: string) => void;
  place: Place;
  onGoTo: (place: Place) => void;
  children: ReactNode;
};

/** The app's own shell, with a search box in its header in place of the button that opens the command menu. */
export const EstateShell = ({
  words,
  onWordsChange,
  find,
  onSearch,
  onOpen,
  place,
  onGoTo,
  children,
}: EstateShellProps) => {
  const isPhone = usePhone() === true;
  const { pathname, search } = useShownUrl();

  const [isExpanded, setIsExpanded] = useState(true);

  // The sketch is one address, so its own links change the place without leaving it.
  const here = `${pathname}${search}`;

  const links = TOOLS.map(({ id, href, ...tool }) => ({
    ...tool,
    href: id === place ? here : href,
    onClick: (event: MouseEvent) => {
      event.preventDefault();
      onGoTo(id);
    },
  }));

  const entries = [...links, ...PLACES].map((link) => (
    <SidebarLink key={link.name} {...link} expanded activeMatch="exact" />
  ));

  const searchBox = (
    <EstateSearch
      words={words}
      onWordsChange={onWordsChange}
      find={find}
      onSearch={onSearch}
      onOpen={onOpen}
    />
  );

  return (
    <div className={classes.frame} data-pull-surface>
      <AppHeader
        brand={
          <UnstyledButton
            className={classes.brand}
            aria-label="Graffiti, Home"
            onClick={() => onGoTo("home")}
          >
            <GraffitiMark swayOnHover />
          </UnstyledButton>
        }
        center={<div className={classes.search}>{searchBox}</div>}
        centerWide={!isPhone}
        centerOnPhone
        end={
          <>
            <EstateBell />

            {isPhone ? (
              <PhoneMenu
                user={{
                  name: "You",
                  email: "you@example.com",
                  avatar: <AccountAvatar name="You" size={32} />,
                  href: "/tools/settings",
                }}
              >
                {entries}
              </PhoneMenu>
            ) : (
              <AccountMenu
                user={{ name: "You", email: "you@example.com" }}
                avatar={<AccountAvatar name="You" size={28} />}
                profileHref="/tools/settings"
                avatarLabel="Your account (You)"
                appearance="theme"
                footer={
                  <>
                    <Menu.Item leftSection={<ChatCenteredTextIcon size={15} />}>
                      Send feedback
                    </Menu.Item>
                    <Menu.Item leftSection={<SignOutIcon size={15} />}>Sign Out</Menu.Item>
                  </>
                }
              >
                <Menu.Item
                  component={Link}
                  href="/tools/settings"
                  leftSection={<UserIcon size={15} />}
                >
                  Account
                </Menu.Item>
              </AccountMenu>
            )}
          </>
        }
      />

      <div className={classes.body}>
        <Sidebar
          aria-label="Main"
          expanded={isExpanded}
          onToggle={() => setIsExpanded(!isExpanded)}
          bottom={PLACES.map((place) => (
            <SidebarLink key={place.name} {...place} expanded={isExpanded} activeMatch="exact" />
          ))}
        >
          {links.map((link) => (
            <SidebarLink key={link.name} {...link} expanded={isExpanded} activeMatch="exact" />
          ))}
        </Sidebar>

        <main className={classes.main}>{children}</main>
      </div>

      <TabBar aria-label="Main">
        {links.map(({ onClick: _, ...link }) => (
          <TabBarLink key={link.name} {...link} activeMatch="exact" />
        ))}
        {PLACES.map((place) => (
          <TabBarLink key={place.name} {...place} activeMatch="exact" />
        ))}
      </TabBar>
    </div>
  );
};

const TOOLS = [
  { id: "home", name: "Home", href: "/tools/feed", icon: HouseIcon, color: "pink" },
  { id: "files", name: "Files", href: "/tools/files", icon: FolderIcon, color: "orange" },
] as const;

const PLACES = [
  { name: "Settings", href: "/tools/settings", icon: GearSixIcon, color: "grape" } as const,
];
