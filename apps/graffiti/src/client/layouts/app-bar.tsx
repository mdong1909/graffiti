import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { ToolStageBadge } from "@graffiti/shell/ToolStageBadge.tsx";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { useNavigation } from "@void/react";

import { SendFeedback } from "~/tools/feedback/send-feedback";
import { getHomePath } from "~/tools/registry";

import { useSession } from "../auth/session";
import { AccountMenu } from "../navigation/account-menu";
import { AppHelp } from "../navigation/app-help";
import { AppSearch } from "../navigation/app-search";
import { AppShortcuts } from "../navigation/app-shortcuts";
import { AppPhoneMenu } from "../navigation/phone-menu";
import { AppBell } from "../notifications/app-bell";
import type { HeaderTool } from "./header-tool";

import classes from "./app-bar.module.css";

type AppBarProps = {
  /** The tool or place the page is in, named after the mark. */
  tool?: HeaderTool | null;
};

/** The bar across the top of every signed-in page: the mark, where the page is, search and the account menu. */
export const AppBar = ({ tool }: AppBarProps) => {
  const { team } = useSession();
  const isLoading = useNavigation().state === "loading";

  return (
    <div className={classes.bar} data-testid="app-bar">
      <AppShortcuts />

      <AppHelp />

      <AppHeader
        app={{ name: "Graffiti", home: getHomePath(team?.access ?? null) }}
        brand={<GraffitiMark swayOnHover />}
        tool={tool ?? undefined}
        toolAside={tool && <ToolStageBadge tool={tool} />}
        center={
          <div className={classes.search}>
            <AppSearch />
          </div>
        }
        centerOnPhone
        end={
          <>
            {/* A phone has feedback and the account in its menu instead. The feedback form shows from here either way. */}
            <span className={classes.wideOnly}>
              <SendFeedback />
            </span>

            <AppBell />

            <span className={classes.wideOnly}>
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
