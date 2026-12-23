import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import type { AppHeaderTool } from "@graffiti/shell/AppHeader.tsx";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { ActionIcon } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useNavigation } from "@void/react";
import { useState } from "react";

import { AccountMenu } from "../navigation/account-menu";
import { AppCommandMenu } from "../navigation/app-command-menu";
import { SearchButton } from "../navigation/search-button";

import classes from "./app-bar.module.css";

type AppBarProps = {
  /** The tool the page is in, named after the mark. */
  tool?: AppHeaderTool;
  /** What the page is in when that isn't a tool, like Settings. */
  title?: string;
};

/** The bar across the top of every signed-in page: the mark, where the page is, search and the account menu. */
export const AppBar = ({ tool, title }: AppBarProps) => {
  const isLoading = useNavigation().state === "loading";

  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false);

  const openCommandMenu = () => setIsCommandMenuOpen(true);

  return (
    <div className={classes.bar} data-testid="app-bar">
      <AppHeader
        app={APP}
        brand={
          <>
            <GraffitiMark />
            <span className={classes.name}>Graffiti</span>
          </>
        }
        tool={tool}
        title={title && <span className={classes.title}>{title}</span>}
        center={<SearchButton onClick={openCommandMenu} />}
        end={
          <>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              className={classes.phoneSearch}
              aria-label="Search"
              onClick={openCommandMenu}
            >
              <MagnifyingGlassIcon size={18} />
            </ActionIcon>

            <AccountMenu />
          </>
        }
        loading={isLoading}
      />

      <AppCommandMenu open={isCommandMenuOpen} onOpenChange={setIsCommandMenuOpen} />
    </div>
  );
};

const APP = { name: "Graffiti" };
