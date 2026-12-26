import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type React from "react";

export type AppSession = SessionState & {
  /**
   * The team the person works in, or null when they belong to none now.
   */
  team: TeamSession | null;
};

interface SessionProviderProps {
  children: React.ReactNode;
  initialSession: AppSession | null;

  /**
   * Reads the signed-in session, `null` when signed out, or `undefined` when it couldn't be read. The app passes one that calls Better
   * Auth through `void/client`, which a package cannot import.
   */
  loadSession: () => Promise<SessionState | null | undefined>;

  /**
   * Reads the signed-in user's team, as the server puts them in the shared page data.
   */
  loadTeam: () => Promise<TeamSession | null>;

  /**
   * The current path. The session refreshes in the background whenever it changes.
   */
  pathname: string;
}

interface SessionContextValue {
  sessionData: AppSession | null;
  refreshSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export const useSession = () => {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error("useSession must be used within a SessionProvider");
  }

  if (!context.sessionData) {
    throw new Error("Session not found");
  }

  return {
    ...context.sessionData,
    refreshSession: context.refreshSession,
  };
};

export const useOptionalSession = () => {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error("useOptionalSession must be used within a SessionProvider");
  }

  return context;
};

export const SessionProvider = ({
  children,
  initialSession,
  loadSession,
  loadTeam,
  pathname,
}: SessionProviderProps) => {
  const [session, setSession] = useState<AppSession | null>(initialSession);

  const refreshSession = useCallback(
    () =>
      readSession(loadSession, loadTeam).then((nextSession) => {
        if (nextSession !== undefined) {
          setSession(nextSession);
        }
      }),
    [loadSession, loadTeam],
  );

  useEffect(() => {
    const onFocus = () => {
      void refreshSession();
    };

    window.addEventListener("focus", onFocus);

    return () => {
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshSession]);

  // The server read the session for the page it rendered, so that page starts out fresh.
  const freshPathnameRef = useRef(initialSession ? pathname : null);

  /**
   * Refresh session in background on navigation.
   */
  const refreshAfterNavigation = useEffectEvent(() => {
    if (freshPathnameRef.current === pathname) {
      return;
    }

    freshPathnameRef.current = null;
    void refreshSession();
  });

  useEffect(() => {
    refreshAfterNavigation();
  }, [pathname]);

  return (
    <SessionContext.Provider
      value={{
        sessionData: session,
        refreshSession,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
};

/**
 * Resolves to the fresh session, `null` when signed out, or `undefined` when the team fetch
 * failed on a transient network error and the current session should stay as it is.
 */
const readSession = async (
  loadSession: SessionProviderProps["loadSession"],
  loadTeam: SessionProviderProps["loadTeam"],
): Promise<AppSession | null | undefined> => {
  // Both at once: signed out, the team's answer is left unused.
  const [newSession, team] = await Promise.all([loadSession(), readTeam(loadTeam)]);

  if (!newSession) {
    return newSession;
  }

  // Skip session update if the team fetch was aborted due to a transient
  // network error (e.g. page refresh while fetch was in-flight).
  if (team === undefined) {
    return undefined;
  }

  return {
    session: newSession.session,
    user: newSession.user,
    team,
  };
};

/** The team, or `undefined` on a transient network error. */
const readTeam = async (loadTeam: SessionProviderProps["loadTeam"]) =>
  await loadTeam().catch((error: unknown) => {
    const errorMessage = error instanceof Error ? error.message.toLowerCase() : "";

    const isNetworkError =
      errorMessage.includes("networkerror") || errorMessage.includes("failed to fetch");

    // If the error is a transient network/abort error (e.g. page refresh while
    // fetch was in-flight), return undefined to signal we should skip the state update.
    if (isNetworkError) {
      return undefined;
    }

    // Todo: (RR7) Log
    return null;
  });
