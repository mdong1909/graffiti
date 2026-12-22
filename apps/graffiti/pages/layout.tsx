import '../src/app.css';

import { SessionProvider } from '@graffiti/lib/client-only/providers/session';
import { GravityProvider } from '@graffiti/ui/gravity/provider';
import { Toaster } from '@graffiti/ui/primitives/toaster';
import { TooltipProvider } from '@graffiti/ui/primitives/tooltip';
import { useRouter, useShared } from '@void/react';
import type { ComponentProps, ReactNode } from 'react';
import { useCallback, useEffect } from 'react';
import { useFateClient } from 'react-fate';
import { ThemeProvider, useTheme } from 'remix-themes';
import { VoidFateClient } from 'void-fate/react';

import { loadSession } from '../src/client/load-session';
import { loadTeams } from '../src/client/load-teams';
import { applyPublicConfig } from '../src/client/public-config';

export default function Layout({ children }: { children: ReactNode }) {
  const { theme, disableAnimations, session, config } = useShared();

  applyPublicConfig(config);

  const router = useRouter();

  // Server-rendered inputs look ready before React takes them over, and hydration resets controlled
  // inputs to their state. E2E tests wait for this mark before typing (`e2e/fixtures/test.ts`).
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true';
  }, []);

  return (
    <ThemeProvider specifiedTheme={theme} themeAction="/api/theme">
      <ThemeClassSync />

      {disableAnimations && (
        <style>{`*, *::before, *::after { animation: none !important; transition-duration: 0.001s !important; transition-delay: 0s !important; }`}</style>
      )}

      <LiveGravityProvider>
        <VoidFateClient durableMutations={NO_DURABLE_MUTATIONS} userId={session ? String(session.user.id) : null}>
          <AppSessionProvider initialSession={session} pathname={router.path}>
            <TooltipProvider>
              {children}

              <Toaster />
            </TooltipProvider>
          </AppSessionProvider>
        </VoidFateClient>
      </LiveGravityProvider>
    </ThemeProvider>
  );
}

// Every write is sent now or fails now: nothing is queued in the browser, and nothing is saved to IndexedDB (no
// `persistence`), so documents and signer emails never stay on a shared machine.
const NO_DURABLE_MUTATIONS: Array<never> = [];

// Inside `VoidFateClient`, because the session's teams are read through fate.
const AppSessionProvider = ({
  children,
  initialSession,
  pathname,
}: Omit<ComponentProps<typeof SessionProvider>, 'loadSession' | 'loadTeams'>) => {
  const fate = useFateClient();

  const loadSessionTeams = useCallback(async () => await loadTeams(fate), [fate]);

  return (
    <SessionProvider
      initialSession={initialSession}
      loadSession={loadSession}
      loadTeams={loadSessionTeams}
      pathname={pathname}
    >
      {children}
    </SessionProvider>
  );
};

// The shared `theme` is the server's snapshot from page load; a switch only updates remix-themes' state.
const LiveGravityProvider = ({ children }: { children: ReactNode }) => {
  const [theme] = useTheme();

  return <GravityProvider colorScheme={theme}>{children}</GravityProvider>;
};

// remix-themes only keeps the theme in state; Void renders `<html>` itself, so nothing else puts the chosen theme on it after the page loads.
const ThemeClassSync = () => {
  const [theme] = useTheme();

  useEffect(() => {
    if (!theme) {
      return;
    }

    const root = document.documentElement;

    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    root.dataset.theme = theme;
  }, [theme]);

  return null;
};
