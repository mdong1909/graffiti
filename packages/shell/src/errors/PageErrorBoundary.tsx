import { useRouter } from "@void/react";
import type { ReactNode } from "react";

import { errorDebugText, failureMessage } from "./copy.ts";
import { useErrorReporting } from "./ErrorReporting.tsx";
import { ErrorView } from "./ErrorView.tsx";
import { FailureBoundary, recentFailure } from "./FailureBoundary.tsx";
import type { CaughtFailure } from "./FailureBoundary.tsx";

/** What the screen calls the page, for its words and for Send feedback's list of failures. */
const THIS_PAGE = "This page";

/**
 * Catches what throws while rendering in the browser inside the app's layout, so the frame
 * around it stays usable, until the page's URL changes. Void catches a page's own failures first and
 * draws `_error` (`PageError`); failures on the server go there too. The error is reported with a
 * reference made here, which the screen shows and the copied debug details carry, stack included.
 * Try again loads the page's data again (Void's `router.refresh()`) before drawing it.
 */
export function PageErrorBoundary({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <FailureBoundary
      failed={{ kind: "page" }}
      where={THIS_PAGE}
      resetKey={router.url.href}
      look={(failure) => (
        <PageFailure
          failure={failure}
          onRetry={async () => {
            try {
              await router.refresh();
            } finally {
              failure.redraw();
            }
          }}
        />
      )}
    >
      {children}
    </FailureBoundary>
  );
}

function PageFailure({
  failure,
  onRetry,
}: {
  failure: CaughtFailure;
  onRetry: () => Promise<void>;
}) {
  const { contact, debugContext, onReport } = useErrorReporting();
  const { error, reference, at } = failure;
  return (
    <ErrorView
      title="This page couldn’t load"
      message={failureMessage(error.message, THIS_PAGE, contact)}
      detail={import.meta.env.DEV ? (error.stack ?? error.message) : null}
      reference={reference}
      debugText={async () =>
        errorDebugText({
          reference,
          status: null,
          url: window.location.href,
          at,
          message: error.message,
          stack: error.stack ?? null,
          context: debugContext ? await debugContext() : null,
        })
      }
      onRetry={onRetry}
      onReport={onReport && (() => onReport(recentFailure(failure, THIS_PAGE)))}
    />
  );
}
