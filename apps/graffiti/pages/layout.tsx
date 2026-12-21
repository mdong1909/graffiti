import '../src/app.css';

import { SessionProvider } from '@graffiti/lib/client-only/providers/session';
import { TrpcProvider } from '@graffiti/trpc/react';
import { Toaster } from '@graffiti/ui/primitives/toaster';
import { TooltipProvider } from '@graffiti/ui/primitives/tooltip';
import { useRouter, useShared } from '@void/react';
import type { ComponentProps, ReactNode } from 'react';
import { useCallback, useEffect } from 'react';
import { useFateClient } from 'react-fate';
import { ThemeProvider, useTheme } from 'remix-themes';
import { VoidFateClient } from 'void-fate/react';

import { loadOrganisations } from '../src/client/load-organisations';
import { loadSession } from '../src/client/load-session';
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

      <VoidFateClient durableMutations={NO_DURABLE_MUTATIONS} userId={session ? String(session.user.id) : null}>
        <AppSessionProvider initialSession={session} pathname={router.path}>
          <TooltipProvider>
            <TrpcProvider>
              {children}

              <Toaster />
            </TrpcProvider>
          </TooltipProvider>
        </AppSessionProvider>
      </VoidFateClient>
    </ThemeProvider>
  );
}

// Every write is sent now or fails now: nothing is queued in the browser, and nothing is saved to IndexedDB (no
// `persistence`), so documents and signer emails never stay on a shared machine.
const NO_DURABLE_MUTATIONS: Array<never> = [];

// Inside `VoidFateClient`, because the session's organisations are read through fate.
const AppSessionProvider = ({
  children,
  initialSession,
  pathname,
}: Omit<ComponentProps<typeof SessionProvider>, 'loadSession' | 'loadOrganisations'>) => {
  const fate = useFateClient();

  const loadSessionOrganisations = useCallback(async () => await loadOrganisations(fate), [fate]);

  return (
    <SessionProvider
      initialSession={initialSession}
      loadSession={loadSession}
      loadOrganisations={loadSessionOrganisations}
      pathname={pathname}
    >
      {children}
    </SessionProvider>
  );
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
