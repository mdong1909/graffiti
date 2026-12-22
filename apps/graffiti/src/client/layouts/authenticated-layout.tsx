import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { useSession } from "@graffiti/ui/providers/session";
import { Link, useRouter, useShared } from "@void/react";
import type { ReactNode } from "react";

import { getToolForPath, getVisibleTools } from "~/tools/registry";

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
          <Button asChild>
            <Link href="/">Go home</Link>
          </Button>
        }
      />
    );
  }

  return (
    <TeamProvider team={team}>
      <div className={cn(layoutMode === "settings" && classes.settingsShell)}>
        {!user.emailVerified && <VerifyEmailBanner email={user.email} />}

        {banner && !hideHeader && <AppBanner banner={banner} />}

        {!hideHeader && <Header fullWidth={layoutMode === "settings"} />}

        <main
          className={cn(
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
