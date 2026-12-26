import "../src/app.css";
import { DEFAULT_APPEARANCE } from "@graffiti/shared/theme/appearance.ts";
import type { Appearance, ColorMode } from "@graffiti/shared/theme/appearance.ts";
import { themeBase } from "@graffiti/shared/theme/bases.ts";
import { AppProvider } from "@graffiti/ui/AppProvider";
import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { useNonce, useRouter, useShared } from "@void/react";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { useFateClient } from "react-fate";
import { VoidFateClient } from "void-fate/react";

import { SessionProvider } from "~/client/auth/session";

import { loadSession } from "../src/client/auth/load-session";
import { applyPublicConfig } from "../src/client/public-config";
import { loadTeam } from "../src/client/team/load-team";
import { CLOCK_COOKIE } from "../src/shared/clock-cookie";

export default function Layout({ children }: { children: ReactNode }) {
  const { colorMode, disableAnimations, session, config, clock, renderedAt } = useShared();

  applyPublicConfig(config);

  const router = useRouter();
  const nonce = useNonce();

  // Server-rendered inputs look ready before React takes them over, and hydration resets controlled
  // inputs to their state. E2E tests wait for this mark before typing (`e2e/fixtures/test.ts`).
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);

  return (
    <>
      {disableAnimations && (
        <style
          nonce={nonce}
        >{`*, *::before, *::after { animation: none !important; transition-duration: 0.001s !important; transition-delay: 0s !important; }`}</style>
      )}

      <SavedAppProvider initialMode={colorMode}>
        <VoidFateClient
          durableMutations={NO_DURABLE_MUTATIONS}
          userId={session ? String(session.user.id) : null}
        >
          <TimeProvider clock={clock} renderedAt={renderedAt} cookie={CLOCK_COOKIE}>
            <AppSessionProvider initialSession={session} pathname={router.path}>
              {children}
            </AppSessionProvider>
          </TimeProvider>
        </VoidFateClient>
      </SavedAppProvider>
    </>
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

  const loadSessionTeam = async () => await loadTeam(fate);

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

const COLOR_MODE_CHANNEL = "color-mode";

// Only light or dark can be changed here, so the other bases' CSS would be dead weight in every page.
const THEME_BASES = [themeBase(DEFAULT_APPEARANCE.base)];

// The person's light or dark choice, kept in a cookie so the server draws it. `initialMode` is the server's snapshot
// from page load; a change here is saved and sent to the browser's other tabs.
const SavedAppProvider = ({
  children,
  initialMode,
}: {
  children: ReactNode;
  initialMode: ColorMode;
}) => {
  const [mode, setMode] = useState(initialMode);
  // One channel for both sending and listening, because a channel never hears its own messages.
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    const channel = new BroadcastChannel(COLOR_MODE_CHANNEL);
    channelRef.current = channel;

    channel.addEventListener("message", (event: MessageEvent<ColorMode>) => setMode(event.data));

    return () => channel.close();
  }, []);

  const appearance = {
    value: { ...DEFAULT_APPEARANCE, mode },
    save: async (next: Appearance) => {
      setMode(next.mode);
      channelRef.current?.postMessage(next.mode);
      await saveColorMode(next.mode);
    },
  };

  return (
    <AppProvider appearance={appearance} bases={THEME_BASES}>
      {children}
    </AppProvider>
  );
};

// A failed save only means the next page load has the old mode. It must not reject, because `AppProvider` runs each
// save after the one before it.
const saveColorMode = async (mode: ColorMode) => {
  await fetch("/api/theme", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ theme: mode === "auto" ? null : mode }),
  }).catch(() => null);
};
