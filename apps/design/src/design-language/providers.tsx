import "../app/client/loading/labels.ts";
import { DEFAULT_APPEARANCE } from "@graffiti/shared/theme/appearance.ts";
import { ShellPageContext } from "@graffiti/shell/shellPage.ts";
import { AppProvider } from "@graffiti/ui/AppProvider";
import { IdentityProvider } from "@graffiti/ui/people/identity";
import { RedactedSecretTip } from "@graffiti/ui/RedactedSecret";
import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { useMantineColorScheme } from "@mantine/core";
import { useShared } from "@void/react";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { FateClient } from "react-fate";

import { app } from "../app/client/app.ts";
import { graffitiIdentity } from "../app/client/identity/identityApp.tsx";
import { TimeConverter } from "../app/client/identity/TimeConverter.tsx";
import { GraffitiMarkdownProvider } from "../app/client/ui/GraffitiMarkdownProvider.tsx";
import { demoFate } from "../reference/demoPeople";

/**
 * What the design system needs around a page. There is no server here: records come from the
 * reference's made-up people, nobody is signed in, and light or dark follows this app's switch.
 */
export const DesignLanguageProviders = ({ children }: { children: ReactNode }) => {
  const { renderedAt } = useShared();
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  const appearance = useMemo(
    () => ({
      value: { ...DEFAULT_APPEARANCE, mode: colorScheme },
      save: (next: typeof DEFAULT_APPEARANCE) => setColorScheme(next.mode),
    }),
    [colorScheme, setColorScheme],
  );

  return (
    <FateClient client={demoFate}>
      <ShellPageContext value={{ app, shared: null, signedIn: false }}>
        <AppProvider appearance={appearance}>
          <TimeProvider clock={{ timeZone: "UTC" }} renderedAt={renderedAt}>
            <IdentityProvider app={graffitiIdentity}>
              <GraffitiMarkdownProvider>{children}</GraffitiMarkdownProvider>
              <TimeConverter />
            </IdentityProvider>
          </TimeProvider>
          <RedactedSecretTip />
        </AppProvider>
      </ShellPageContext>
    </FateClient>
  );
};
