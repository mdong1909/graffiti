import type { ErrorPageProps, LinkProps } from "@void/react";
import { useEffect } from "react";

import { errorDebugText, failureMessage } from "./copy.ts";
import { useErrorReporting } from "./ErrorReporting.tsx";
import { ErrorView } from "./ErrorView.tsx";
import { recordFailure } from "./recent.ts";
import type { RecentFailure } from "./recent.ts";
import { reloadPage } from "./reloadPage.ts";

/**
 * An app's `pages/_error.tsx`, as it is: `export { PageError as default } from
 * "./index.ts"`. A page whose loader or render failed.
 *
 * A 4xx is a deliberate refusal from a loader, whose message is written for the visitor. A 5xx
 * says in plain words what failed, gives Void's reference for it to quote (`error.id`: the
 * request's Ray ID, or a random one for a failure in the browser, which Void logs or reports
 * under the same id), and copies the debug details, with the stack in development. Who to tell
 * and what to add to the details come from `ErrorReporting`, or these props. Development shows
 * the real message too; Void sends production a generic one.
 */
export function PageError({
  error,
  contact,
  debugContext,
  onReport,
  homeHref,
}: {
  error: ErrorPageProps["error"];
  /** Who to tell when it keeps happening; `ErrorReporting`'s by default. */
  contact?: string | undefined;
  /** What to add to the copied debug details; `ErrorReporting`'s by default. */
  debugContext?: (() => Promise<string>) | undefined;
  /** Report this; `ErrorReporting`'s by default. */
  onReport?: ((failure: RecentFailure) => void) | undefined;
  homeHref?: LinkProps["href"] | undefined;
}) {
  const reporting = useErrorReporting();
  const addContext = debugContext ?? reporting.debugContext;
  const report = onReport ?? reporting.onReport;
  const broken = error.status >= 500;
  // Recorded once it shows in the browser, never while the server renders it.
  useEffect(() => {
    if (broken) {
      recordFailure({
        reference: error.id,
        where: "This page",
        status: error.status,
        message: error.message,
        at: Date.now(),
      });
    }
  }, [broken, error.id, error.status, error.message]);

  if (!broken) {
    return (
      <ErrorView
        status={error.status}
        title="This page can’t be shown"
        message={error.message}
        onRetry={reloadPage}
        homeHref={homeHref}
      />
    );
  }

  return (
    <ErrorView
      status={error.status}
      title="This page couldn’t load"
      message={failureMessage(error.message, "This page", contact ?? reporting.contact)}
      detail={import.meta.env.DEV ? (error.stack ?? error.message) : null}
      reference={error.id}
      debugText={async () =>
        errorDebugText({
          reference: error.id,
          status: error.status,
          url: window.location.href,
          at: new Date(),
          message: error.message,
          stack: error.stack ?? null,
          context: addContext ? await addContext() : null,
        })
      }
      // The whole page again, not just its loader: a server render or a module that failed to
      // load gets another go too.
      onRetry={reloadPage}
      onReport={
        report &&
        (() =>
          report({
            reference: error.id,
            where: "This page",
            status: error.status,
            message: error.message,
            at: Date.now(),
          }))
      }
      homeHref={homeHref}
    />
  );
}
