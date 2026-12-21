import type { TGetOrganisationSessionResponse } from '@graffiti/lib/types/organisation/organisation-session';
import type React from 'react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

import type { SessionState } from '../../types/session-user';

export type AppSession = SessionState & {
  organisations: TGetOrganisationSessionResponse;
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
   * Reads the signed-in user's organisations, with their teams, as the server puts them in the shared page data.
   */
  loadOrganisations: () => Promise<TGetOrganisationSessionResponse>;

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
    throw new Error('useSession must be used within a SessionProvider');
  }

  if (!context.sessionData) {
    throw new Error('Session not found');
  }

  return {
    ...context.sessionData,
    refreshSession: context.refreshSession,
  };
};

export const useOptionalSession = () => {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error('useOptionalSession must be used within a SessionProvider');
  }

  return context;
};

export const SessionProvider = ({
  children,
  initialSession,
  loadSession,
  loadOrganisations,
  pathname,
}: SessionProviderProps) => {
  const [session, setSession] = useState<AppSession | null>(initialSession);

  const refreshSession = useCallback(async () => {
    const newSession = await loadSession();

    if (!newSession) {
      setSession(null);
      return;
    }

    const organisations = await loadOrganisations().catch((error: unknown) => {
      const errorMessage = error instanceof Error ? error.message.toLowerCase() : '';

      const isNetworkError = errorMessage.includes('networkerror') || errorMessage.includes('failed to fetch');

      // If the error is a transient network/abort error (e.g. page refresh while
      // fetch was in-flight), return null to signal we should skip the state update.
      if (isNetworkError) {
        return null;
      }

      // Todo: (RR7) Log
      return [];
    });

    // Skip session update if the organisation fetch was aborted due to a transient
    // network error (e.g. page refresh while fetch was in-flight).
    if (organisations === null) {
      return;
    }

    setSession({
      session: newSession.session,
      user: newSession.user,
      organisations,
    });
  }, [loadSession, loadOrganisations]);

  useEffect(() => {
    const onFocus = () => {
      void refreshSession();
    };

    window.addEventListener('focus', onFocus);

    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshSession]);

  /**
   * Refresh session in background on navigation.
   */
  useEffect(() => {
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
