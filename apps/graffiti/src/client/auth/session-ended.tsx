import { useRouter } from "@void/react";
import { Component, useEffect } from "react";
import type { ReactNode } from "react";

/**
 * The session ended while the app was open. A client navigation opens a page without asking the server, so this loads
 * the page afresh: the server sends the person to sign in, and nothing they had read stays in the tab.
 */
export const SessionEnded = () => {
  const { url } = useRouter();

  useEffect(() => {
    // The page can be drawn a moment before its address is written.
    if (window.location.pathname === url.pathname) {
      window.location.reload();
    } else {
      window.location.assign(url);
    }
    // oxlint-disable-next-line react/exhaustive-deps -- once
  }, []);

  return null;
};

/**
 * Around a page that reads its data in the browser. When the session has ended, that read can be refused before the app
 * has noticed, and the person should get to sign in, not an error page.
 */
export class SessionEndedBoundary extends Component<
  { children: ReactNode },
  SessionEndedBoundaryState
> {
  override state: SessionEndedBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): SessionEndedBoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override render() {
    const { error } = this.state;

    if (error === null) {
      return this.props.children;
    }

    if (isSignedOut(error)) {
      return <SessionEnded />;
    }

    throw error;
  }
}

const isSignedOut = (error: Error) => "code" in error && error.code === "UNAUTHORIZED";

type SessionEndedBoundaryState = {
  error: Error | null;
};
