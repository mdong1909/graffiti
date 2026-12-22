import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { useSession } from "@graffiti/ui/providers/session";
import { Link, useParams, useRouter, useShared } from "@void/react";
import type { ReactNode } from "react";

import { VerifyEmailBanner } from "../../src/client/auth/verify-email-banner";
import { AppBanner } from "../../src/client/layouts/app-banner";
import { Header } from "../../src/client/layouts/app-header";
import { GenericErrorLayout } from "../../src/client/layouts/generic-error-layout";
import { getLayoutMode, shouldHideAppHeader } from "../../src/client/layouts/layout-mode";
import { TeamProvider } from "../../src/client/team/team-provider";

import classes from "../../src/client/layouts/authenticated-layout.module.css";

export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const { banner } = useShared();

  const { user, teams } = useSession();

  const { path } = useRouter();

  const { teamUrl } = useParams<{ teamUrl?: string }>();

  const layoutMode = getLayoutMode(path);

  const currentTeam = teams.find((team) => team.url === teamUrl);

  const teamNotFound = teamUrl && !currentTeam;

  const hideHeader = shouldHideAppHeader(path);

  if (teamNotFound) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: {
            heading: "Team not found",
            subHeading: "404 Team not found",
            message:
              "The team you are looking for may have been removed, renamed or may have never existed.",
          },
        }}
        primaryButton={
          <Button asChild>
            <Link href="/">Go home</Link>
          </Button>
        }
      />
    );
  }

  return (
    <TeamProvider team={currentTeam || null}>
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
}
