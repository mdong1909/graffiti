import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import type { TGetTeamsSessionResponse } from "@graffiti/shared/types/team/team-session.ts";
import type React from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type AppSession = SessionState & {
  teams: TGetTeamsSessionResponse;
};

interface SessionProviderProps {
  children: React.ReactNode;
  initialSession: AppSession | null;

  /**
   * Reads the signed-in session, or `null` when signed out. The app passes one that calls Better
   * Auth through `void/client`, which a package cannot import.
   */
  loadSession: () => Promise<SessionState | null>;

  /**
   * Reads the signed-in user's teams, as the server puts them in the shared page data.
   */
  loadTeams: () => Promise<TGetTeamsSessionResponse>;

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
  loadTeams,
  pathname,
}: SessionProviderProps) => {
  const [session, setSession] = useState<AppSession | null>(initialSession);

  const refreshSession = useCallback(
    () =>
      readSession(loadSession, loadTeams).then((nextSession) => {
        if (nextSession !== undefined) {
          setSession(nextSession);
        }
      }),
    [loadSession, loadTeams],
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
  useEffect(() => {
    if (freshPathnameRef.current === pathname) {
      return;
    }

    freshPathnameRef.current = null;
    void refreshSession();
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
 * Resolves to the fresh session, `null` when signed out, or `undefined` when the teams fetch
 * failed on a transient network error and the current session should stay as it is.
 */
const readSession = async (
  loadSession: SessionProviderProps["loadSession"],
  loadTeams: SessionProviderProps["loadTeams"],
): Promise<AppSession | null | undefined> => {
  const newSession = await loadSession();

  if (!newSession) {
    return null;
  }

  const teams = await loadTeams().catch((error: unknown) => {
    const errorMessage = error instanceof Error ? error.message.toLowerCase() : "";

    const isNetworkError =
      errorMessage.includes("networkerror") || errorMessage.includes("failed to fetch");

    // If the error is a transient network/abort error (e.g. page refresh while
    // fetch was in-flight), return null to signal we should skip the state update.
    if (isNetworkError) {
      return null;
    }

    // Todo: (RR7) Log
    return [];
  });

  // Skip session update if the teams fetch was aborted due to a transient
  // network error (e.g. page refresh while fetch was in-flight).
  if (teams === null) {
    return undefined;
  }

  return {
    session: newSession.session,
    user: newSession.user,
    teams,
  };
};
