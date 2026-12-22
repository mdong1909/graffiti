import { Button } from "@graffiti/ui/primitives/button";
import { Link, useRouter } from "@void/react";
import type { ReactNode } from "react";
import { routeUrl } from "void/routes";

import { GenericErrorLayout } from "../../../../src/client/layouts/generic-error-layout";
import { getLayoutMode } from "../../../../src/client/layouts/layout-mode";
import { useOptionalCurrentTeam } from "../../../../src/client/team/team-provider";

import classes from "~/client/team/team-settings.module.css";

export default function TeamLayout({ children }: { children: ReactNode }) {
  const team = useOptionalCurrentTeam();

  const { path } = useRouter();

  const layoutMode = getLayoutMode(path);

  if (!team) {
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
            <Link href={routeUrl("/settings/teams")}>View teams</Link>
          </Button>
        }
      />
    );
  }

  // The key forces a re-render when the team changes, otherwise the page would keep the old team's content.
  return (
    <div key={team.url} className={layoutMode === "settings" ? classes.settingsLayout : undefined}>
      {children}
    </div>
  );
}
