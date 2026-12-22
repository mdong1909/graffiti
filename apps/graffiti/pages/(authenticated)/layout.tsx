import { useSession } from "@graffiti/lib/client-only/providers/session";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { Link, useParams, useRouter, useShared } from "@void/react";
import type { ReactNode } from "react";

import { getLayoutMode, shouldHideAppHeader } from "../../src/client/layout-mode";
import { AppBanner } from "../../src/components/general/app-banner";
import { Header } from "../../src/components/general/app-header";
import { GenericErrorLayout } from "../../src/components/general/generic-error-layout";
import { TeamQuotaBanner } from "../../src/components/general/teams/team-quota-banner";
import { VerifyEmailBanner } from "../../src/components/general/verify-email-banner";
import { TeamProvider } from "../../src/providers/team";

import classes from "../../src/components/pages/authenticated-layout.module.css";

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
        <TeamQuotaBanner />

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
