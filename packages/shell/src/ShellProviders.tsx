import { useTrackFateActivity } from "@graffiti/client/fate/activity.ts";
import type { ShellShared } from "@graffiti/shared/shell/pageData.ts";
import { PagePrefetcher } from "@graffiti/ui/fate/PagePrefetcher";
import { RedactedSecretTip } from "@graffiti/ui/RedactedSecret";
import { AccountAppProvider } from "@graffiti/ui/theme/AccountAppProvider";
import { TimeProvider } from "@graffiti/ui/TimeProvider";
import type { ReactNode } from "react";

import type { AppConfig, DefinedApp } from "./defineApp.ts";
import { ShellPageContext } from "./shellPage.ts";

/**
 * What every page renders inside, under the app's fate client: the viewer's appearance kept on
 * their account, the prefetching of pages people are about to open, what fate is fetching (for
 * loading states that say what they wait on), and times in the viewer's zone,
 * all from the page's shared data (`shellShared`), which `AppFrame` also draws the site banner
 * from. The app's own providers go inside it.
 */
export function ShellProviders({
  app,
  shared,
  signedIn,
  children,
}: {
  app: DefinedApp<AppConfig>;
  shared: ShellShared | null | undefined;
  signedIn: boolean;
  children: ReactNode;
}) {
  useTrackFateActivity();
  return (
    <ShellPageContext value={{ app, shared, signedIn }}>
      <AccountAppProvider
        signedIn={signedIn}
        appearance={shared?.appearance ?? null}
        schemeOverride={shared?.schemeOverride ?? null}
      >
        <PagePrefetcher />
        {/* Times render in the HTML, in the viewer's zone, and tick from there. */}
        <TimeProvider
          clock={shared?.clock ?? { timeZone: "UTC" }}
          renderedAt={shared?.renderedAt ?? null}
          cookie={app.cookie("clock")}
        >
          {children}
        </TimeProvider>
        <RedactedSecretTip />
      </AccountAppProvider>
    </ShellPageContext>
  );
}
