import { usePhone } from "@graffiti/client/phone.ts";
import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { useShownUrl } from "@graffiti/shell/navigation.ts";
import { Sidebar, SidebarLink } from "@graffiti/shell/Sidebar.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { ActionIcon, Avatar, UnstyledButton } from "@mantine/core";
import {
  ArrowLeftIcon,
  FolderIcon,
  GearIcon,
  MagnifyingGlassIcon,
  ShieldIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { MouseEvent, ReactNode } from "react";

import type { EstateFile } from "./estate-files";
import { EstateSearch } from "./estate-search";

import classes from "./estate-shell.module.css";

type EstateShellProps = {
  /** What's in the search box. */
  words: string;
  onWordsChange: (words: string) => void;
  find: (words: string) => ReadonlyArray<EstateFile>;
  /** Shows everything the words find. */
  onSearch: (words: string) => void;
  /** Opens a file, or goes home. */
  onOpen: (id: string | null) => void;
  children: ReactNode;
};

/** The app's own shell, with a search box in its header in place of the button that opens the command menu. */
export const EstateShell = ({
  words,
  onWordsChange,
  find,
  onSearch,
  onOpen,
  children,
}: EstateShellProps) => {
  const isPhone = usePhone() === true;
  const { pathname, search } = useShownUrl();

  const [isExpanded, setIsExpanded] = useState(true);
  const [isPhoneSearchOpen, setIsPhoneSearchOpen] = useState(false);

  // The sketch is one address, so its own links go home without leaving it.
  const here = `${pathname}${search}`;

  const goHome = (event: MouseEvent) => {
    event.preventDefault();
    onOpen(null);
  };

  const searchBox = (
    <EstateSearch
      startsFocused={isPhone}
      words={words}
      onWordsChange={onWordsChange}
      find={find}
      onSearch={onSearch}
      onOpen={(id) => {
        setIsPhoneSearchOpen(false);
        onOpen(id);
      }}
    />
  );

  return (
    <div className={classes.frame}>
      {isPhone && isPhoneSearchOpen ? (
        <div className={classes.phoneSearch}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            aria-label="Close search"
            onClick={() => {
              setIsPhoneSearchOpen(false);
              onWordsChange("");
            }}
          >
            <ArrowLeftIcon size={18} />
          </ActionIcon>
          <div className={classes.phoneBox}>{searchBox}</div>
        </div>
      ) : (
        <AppHeader
          brand={
            <UnstyledButton
              className={classes.brand}
              aria-label="Graffiti, Home"
              onClick={() => onOpen(null)}
            >
              <GraffitiMark swayOnHover />
            </UnstyledButton>
          }
          center={<div className={classes.search}>{searchBox}</div>}
          centerWide={!isPhone}
          end={
            <>
              {isPhone && (
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="lg"
                  aria-label="Search"
                  onClick={() => setIsPhoneSearchOpen(true)}
                >
                  <MagnifyingGlassIcon size={18} />
                </ActionIcon>
              )}
              <Avatar size={32}>YO</Avatar>
            </>
          }
        />
      )}

      <div className={classes.body}>
        <Sidebar
          aria-label="Main"
          expanded={isExpanded}
          onToggle={() => setIsExpanded(!isExpanded)}
          bottom={PLACES.map((place) => (
            <SidebarLink key={place.name} {...place} expanded={isExpanded} activeMatch="exact" />
          ))}
        >
          <SidebarLink
            href={here}
            name="Files"
            icon={FolderIcon}
            color="orange"
            expanded={isExpanded}
            onClick={goHome}
          />
        </Sidebar>

        <main className={classes.main}>{children}</main>
      </div>

      <TabBar aria-label="Main">
        <TabBarLink href={here} name="Files" icon={FolderIcon} color="orange" />
        {PLACES.map((place) => (
          <TabBarLink key={place.name} {...place} activeMatch="exact" />
        ))}
      </TabBar>
    </div>
  );
};

const PLACES = [
  { name: "Admin panel", href: "/tools/settings/admin", icon: ShieldIcon },
  { name: "Settings", href: "/tools/settings", icon: GearIcon },
];
