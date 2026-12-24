import { usePhone } from "@graffiti/client/phone.ts";
import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import type { AppHeaderTool } from "@graffiti/shell/AppHeader.tsx";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { ActionIcon } from "@mantine/core";
import { ArrowLeftIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useNavigation } from "@void/react";
import { useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import { SendFeedback } from "~/tools/feedback/send-feedback";

import { AccountMenu } from "../navigation/account-menu";
import { AppSearch } from "../navigation/app-search";
import { AppShortcuts } from "../navigation/app-shortcuts";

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

  const isPhone = usePhone() === true;
  const [isPhoneSearchOpen, setIsPhoneSearchOpen] = useState(false);

  // Wider, the box is always there and takes the keys itself.
  useHotkeys("mod+k", () => setIsPhoneSearchOpen(true), {
    enabled: isPhone,
    preventDefault: true,
    enableOnFormTags: true,
  });

  if (isPhone && isPhoneSearchOpen) {
    return (
      <div className={classes.bar} data-testid="app-bar">
        <AppShortcuts />

        <div className={classes.phoneRow}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            aria-label="Close search"
            onClick={() => setIsPhoneSearchOpen(false)}
          >
            <ArrowLeftIcon size={18} />
          </ActionIcon>

          <div className={classes.phoneBox}>
            <AppSearch startsFocused onPicked={() => setIsPhoneSearchOpen(false)} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={classes.bar} data-testid="app-bar">
      <AppShortcuts />

      <AppHeader
        app={APP}
        brand={<GraffitiMark swayOnHover />}
        tool={tool}
        title={title && <span className={classes.title}>{title}</span>}
        center={
          !isPhone && (
            <div className={classes.search}>
              <AppSearch />
            </div>
          )
        }
        end={
          <>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              className={classes.phoneSearch}
              aria-label="Search"
              onClick={() => setIsPhoneSearchOpen(true)}
            >
              <MagnifyingGlassIcon size={18} />
            </ActionIcon>

            <SendFeedback />

            <AccountMenu />
          </>
        }
        loading={isLoading}
      />
    </div>
  );
};

const APP = { name: "Graffiti" };
