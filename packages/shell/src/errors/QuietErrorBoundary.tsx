import type { ReactNode } from "react";

import { FailureBoundary } from "./FailureBoundary.tsx";
import { QuietFailure } from "./QuietFailure.tsx";

export interface QuietErrorBoundaryProps {
  /**
   * What failed, for the app's log and development's label: "PersonCard". Written in code, never
   * from a record, since it leaves the browser.
   */
  name: string;
  /** Shown instead, from what the page already had: a hover card's link text, or nothing. */
  fallback: ReactNode;
  /**
   * What the part is about, like the page or the record it shows: when it changes, the boundary
   * tries its children again, so a failure on one thread doesn't stay up on the next.
   */
  resetKey?: string | number | undefined;
  children: ReactNode;
}

/**
 * For a small part whose failure isn't worth interrupting anyone for, like a hover card or a
 * mention: it shows `fallback` instead and reports the error with a reference. It never reads
 * anything again, so a part that reads data goes in a `PagePart`.
 */
export function QuietErrorBoundary({
  name,
  fallback,
  resetKey,
  children,
}: QuietErrorBoundaryProps) {
  return (
    <FailureBoundary
      failed={{ kind: "part", name }}
      resetKey={resetKey}
      look={(failure) => (
        <QuietFailure name={name} failure={failure}>
          {fallback}
        </QuietFailure>
      )}
    >
      {children}
    </FailureBoundary>
  );
}
