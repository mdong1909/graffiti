import { Button } from "@graffiti/ui/primitives/button";
import { Link, useRouter } from "@void/react";
import type { ReactNode } from "react";

import { toHref } from "~/client/href";

import { getLayoutMode } from "../../../../src/client/layout-mode";
import { GenericErrorLayout } from "../../../../src/components/general/generic-error-layout";
import { useOptionalCurrentTeam } from "../../../../src/providers/team";

import classes from "~/components/pages/team/team-settings.module.css";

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
            <Link
              // VOID-WORKAROUND(route-url-client): `routeUrl` from `void/routes` resolves to `.void/routes.d.ts` in the client because of `tsconfigPaths`, which breaks hydration; use it again once Void fixes that.
              href={toHref("/settings/teams")}
            >
              View teams
            </Link>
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
