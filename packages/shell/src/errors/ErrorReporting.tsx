import "./browserReports.ts";
import { createContext, useContext } from "react";
import type { ReactNode } from "react";

import type { RecentFailure } from "./recent.ts";

/** What every error screen under it says and copies, beyond what the error itself gives. */
export interface ErrorReportingConfig {
  /** Who to send the debug details to, as it reads after "send them to": "the Graffiti team". */
  contact?: string | undefined;
  /** Text added to the copied debug details, such as who's signed in. */
  debugContext?: (() => Promise<string>) | undefined;
  /**
   * Opens the app's own way to report the failure, such as its feedback form with the reference
   * attached. With it, every error screen has Report this.
   */
  onReport?: ((failure: RecentFailure) => void) | undefined;
}

const ErrorReportingContext = createContext<ErrorReportingConfig>({});

/**
 * Sets who to tell and what to add to the debug details for every error screen inside it:
 * the page's, a section's, and the shell's own boundary. Put it around the app in its layout.
 */
export function ErrorReporting({
  children,
  ...config
}: ErrorReportingConfig & { children: ReactNode }) {
  return <ErrorReportingContext value={config}>{children}</ErrorReportingContext>;
}

/** The nearest `ErrorReporting`'s settings, or none. */
export function useErrorReporting(): ErrorReportingConfig {
  return useContext(ErrorReportingContext);
}
