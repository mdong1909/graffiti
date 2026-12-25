import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import type { AppHeaderTool } from "@graffiti/shell/AppHeader.tsx";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { useNavigation } from "@void/react";

import { SendFeedback } from "~/tools/feedback/send-feedback";

import { AccountMenu } from "../navigation/account-menu";
import type { AppPlace } from "../navigation/app-places";
import { AppSearch } from "../navigation/app-search";
import { AppShortcuts } from "../navigation/app-shortcuts";
import { AppPhoneMenu } from "../navigation/phone-menu";

import classes from "./app-bar.module.css";

type AppBarProps = {
  /** The tool the page is in, named after the mark. */
  tool?: AppHeaderTool;
  /** What the page is in when that isn't a tool, like Settings. */
  place?: AppPlace | null;
};

/** The bar across the top of every signed-in page: the mark, where the page is, search and the account menu. */
export const AppBar = ({ tool, place }: AppBarProps) => {
  const isLoading = useNavigation().state === "loading";

  return (
    <div className={classes.bar} data-testid="app-bar">
      <AppShortcuts />

      <AppHeader
        app={APP}
        brand={<GraffitiMark swayOnHover />}
        tool={tool}
        title={
          place && (
            <span className={classes.title}>
              <place.icon size={18} className={classes.titleIcon} aria-hidden />
              <span className={classes.titleName}>{place.name}</span>
            </span>
          )
        }
        center={
          <div className={classes.search}>
            <AppSearch />
          </div>
        }
        centerOnPhone
        end={
          <>
            {/* A phone has both in its menu instead. The feedback form shows from here either way. */}
            <span className={classes.wideOnly}>
              <SendFeedback />
              <AccountMenu />
            </span>

            <AppPhoneMenu />
          </>
        }
        loading={isLoading}
      />
    </div>
  );
};

const APP = { name: "Graffiti" };
