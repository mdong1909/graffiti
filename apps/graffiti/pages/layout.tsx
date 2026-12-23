import "../src/app.css";
import { DEFAULT_APPEARANCE } from "@graffiti/shared/theme/appearance.ts";
import type { Appearance } from "@graffiti/shared/theme/appearance.ts";
import { AppProvider } from "@graffiti/ui/AppProvider";
import { useNonce, useRouter, useShared } from "@void/react";
import { useCallback, useEffect, useMemo } from "react";
import type { ComponentProps, ReactNode } from "react";
import { useFateClient } from "react-fate";
import { Theme, ThemeProvider, useTheme } from "remix-themes";
import { VoidFateClient } from "void-fate/react";

import { SessionProvider } from "~/client/auth/session";

import { loadSession } from "../src/client/auth/load-session";
import { applyPublicConfig } from "../src/client/public-config";
import { loadTeam } from "../src/client/team/load-team";

export default function Layout({ children }: { children: ReactNode }) {
  const { theme, disableAnimations, session, config } = useShared();

  applyPublicConfig(config);

  const router = useRouter();
  const nonce = useNonce();

  // Server-rendered inputs look ready before React takes them over, and hydration resets controlled
  // inputs to their state. E2E tests wait for this mark before typing (`e2e/fixtures/test.ts`).
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);

  return (
    <ThemeProvider specifiedTheme={theme} themeAction="/api/theme">
      <ThemeClassSync />

      {disableAnimations && (
        <style
          nonce={nonce}
        >{`*, *::before, *::after { animation: none !important; transition-duration: 0.001s !important; transition-delay: 0s !important; }`}</style>
      )}

      <LiveAppProvider>
        <VoidFateClient
          durableMutations={NO_DURABLE_MUTATIONS}
          userId={session ? String(session.user.id) : null}
        >
          <AppSessionProvider initialSession={session} pathname={router.path}>
            {children}
          </AppSessionProvider>
        </VoidFateClient>
      </LiveAppProvider>
    </ThemeProvider>
  );
}

// Every write is sent now or fails now: nothing is queued in the browser, and nothing is saved to IndexedDB (no
// `persistence`), so documents and signer emails never stay on a shared machine.
const NO_DURABLE_MUTATIONS: Array<never> = [];

// Inside `VoidFateClient`, because the session's team is read through fate.
const AppSessionProvider = ({
  children,
  initialSession,
  pathname,
}: Omit<ComponentProps<typeof SessionProvider>, "loadSession" | "loadTeam">) => {
  const fate = useFateClient();

  const loadSessionTeam = useCallback(async () => await loadTeam(fate), [fate]);

  return (
    <SessionProvider
      initialSession={initialSession}
      loadSession={loadSession}
      loadTeam={loadSessionTeam}
      pathname={pathname}
    >
      {children}
    </SessionProvider>
  );
};

// The person's light or dark choice, kept by remix-themes, as the appearance the design language draws. The shared
// `theme` is the server's snapshot from page load; a switch only updates remix-themes' state.
const LiveAppProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setTheme] = useTheme();

  const appearance = useMemo(
    () => ({
      value: { ...DEFAULT_APPEARANCE, mode: theme ?? ("auto" as const) },
      save: ({ mode }: Appearance) =>
        setTheme(mode === "light" ? Theme.LIGHT : mode === "dark" ? Theme.DARK : null),
    }),
    [theme, setTheme],
  );

  return <AppProvider appearance={appearance}>{children}</AppProvider>;
};

// remix-themes only keeps the theme in state; Void renders `<html>` itself, so nothing else puts the chosen theme on it after the page loads.
const ThemeClassSync = () => {
  const [theme] = useTheme();

  useEffect(() => {
    if (!theme) {
      return;
    }

    const root = document.documentElement;

    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.dataset.theme = theme;
  }, [theme]);

  return null;
};
