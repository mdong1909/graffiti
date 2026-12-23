import { fateActionWorked } from "@graffiti/client/fate/useFateAction.ts";
import type { FateAction } from "@graffiti/client/fate/useFateAction.ts";
import { COLOR_SCHEME_KEY } from "@graffiti/shared/colorScheme.js";
import { DEFAULT_APPEARANCE } from "@graffiti/shared/theme/appearance.ts";
import type { Appearance } from "@graffiti/shared/theme/appearance.ts";
import type { PageAppearance } from "@graffiti/shared/theme/pageAppearance.ts";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useFateClient, view } from "react-fate";

import { AppProvider } from "./AppProvider.tsx";
import { useAppearance } from "./useAppearance.tsx";
import type { AppearanceStore } from "./useAppearance.tsx";

type AppearanceViewer = { __typename: "Viewer"; id: string };

// What saving reads back: nothing of the appearance, since the page already shows it.
const SavedView = view<AppearanceViewer>()({ id: true });

/** The app's fate client, which registers `viewer.setAppearance` (README, Storing it). */
type AppearanceClient = {
  actions: {
    viewer: {
      setAppearance: {
        with: (view: typeof SavedView) => FateAction<{ input: { appearance: Appearance } }>;
      };
    };
  };
};

function useAppearanceClient(): AppearanceClient {
  const fate: unknown = useFateClient();
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the app registers viewer.setAppearance on its fate client (README, Storing it); fate throws on a mutation it doesn't know
  return fate as AppearanceClient;
}

/**
 * `AppProvider` with the viewer's appearance kept on their account: the one the server drew the
 * page with (`pageAppearance`, on full page loads), saved through the app's
 * `viewer.setAppearance`. Signed out, there's nowhere to keep it, so it's the defaults. A page
 * drawn with `?scheme=` in local dev shows changes and saves none, signed in or out, until it's
 * loaded again.
 */
export function AccountAppProvider({
  signedIn,
  appearance,
  schemeOverride,
  children,
}: PageAppearance & { signedIn: boolean; children: ReactNode }) {
  const fate = useAppearanceClient();
  // Kept from the full page load: client navigations send no appearance.
  const [value] = useState(() => appearance ?? DEFAULT_APPEARANCE);
  const [unsaved] = useState(schemeOverride !== null);
  const store = useMemo<AppearanceStore>(
    () => ({
      value,
      save: unsaved
        ? () => {}
        : async (next) => {
            await fateActionWorked(fate.actions.viewer.setAppearance.with(SavedView), {
              input: { appearance: next },
            });
          },
    }),
    [fate, value, unsaved],
  );
  return (
    <AppProvider appearance={signedIn || unsaved ? store : undefined}>
      {signedIn && !unsaved && !import.meta.env.DEV && <AdoptBrowserMode />}
      {children}
    </AppProvider>
  );
}

/**
 * Moves a light or dark mode kept in this browser while signed out, where there's no account to
 * save it to, onto the account, unless the account has a mode already, and forgets it here, once.
 * Never in local dev, where every session and screenshot script shares one dev user and a mode a
 * script left in its browser would become everyone's.
 */
function AdoptBrowserMode() {
  const { appearance, update } = useAppearance();
  const [mode] = useState(appearance.mode);
  useEffect(() => {
    const kept = window.localStorage.getItem(COLOR_SCHEME_KEY);
    if (kept === null) {
      return;
    }
    window.localStorage.removeItem(COLOR_SCHEME_KEY);
    if ((kept === "light" || kept === "dark") && mode === "auto") {
      update({ mode: kept });
    }
  }, [mode, update]);
  return null;
}
