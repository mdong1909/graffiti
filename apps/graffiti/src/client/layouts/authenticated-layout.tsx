import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { Button } from "@mantine/core";
import { Link, useRouter, useShared } from "@void/react";
import { clsx } from "clsx";
import type { ReactNode } from "react";

import { getToolForPath, getVisibleTools } from "~/tools/registry";

import { useSession } from "../auth/session";
import { VerifyEmailBanner } from "../auth/verify-email-banner";
import { TeamProvider } from "../team/team-provider";
import { AppBanner } from "./app-banner";
import { Header } from "./app-header";
import { GenericErrorLayout } from "./generic-error-layout";
import { getLayoutMode, shouldHideAppHeader } from "./layout-mode";

import classes from "./authenticated-layout.module.css";

/**
 * The frame of every signed-in page: the pages in `(authenticated)` and the tools in `(tools)`.
 */
export const AuthenticatedLayout = ({ children }: { children: ReactNode }) => {
  const { banner } = useShared();

  const { user, team } = useSession();

  const { path } = useRouter();

  const layoutMode = getLayoutMode(path);

  const hideHeader = shouldHideAppHeader(path);

  // The page's loader already sent anyone else away. This is for a membership that ended, or a role that changed, while
  // the page was open.
  if (!canSeePath(path, team?.currentTeamRole ?? null)) {
    return (
      <GenericErrorLayout
        errorCode={404}
        primaryButton={
          <Button component={Link} href="/">
            Go home
          </Button>
        }
      />
    );
  }

  return (
    <TeamProvider team={team}>
      <div className={clsx(layoutMode === "settings" && classes.settingsShell)}>
        {!user.emailVerified && <VerifyEmailBanner email={user.email} />}

        {banner && !hideHeader && <AppBanner banner={banner} />}

        {!hideHeader && <Header fullWidth={layoutMode === "settings"} />}

        <main
          className={clsx(
            !hideHeader && layoutMode !== "settings" && classes.main,
            layoutMode === "settings" && classes.settingsMain,
          )}
        >
          {children}
        </main>
      </div>
    </TeamProvider>
  );
};

const canSeePath = (path: string, role: TeamMemberRole | null) => {
  const tool = getToolForPath(path);

  return !tool || getVisibleTools(role).includes(tool);
};
