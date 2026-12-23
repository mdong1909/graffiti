import type { ReactNode } from "react";

import type { CaughtFailure } from "./FailureBoundary.tsx";

import classes from "./QuietFailure.module.css";

/**
 * What a part shows when it failed and nobody is told: `children`, what the page already had. In
 * development it's outlined in red and labeled "<name> failed (ref …)", so a failure that looks like
 * empty content is plain to whoever is building it.
 */
export function QuietFailure({
  name,
  failure: { error, reference },
  children,
}: {
  name: string;
  failure: CaughtFailure;
  children: ReactNode;
}) {
  if (!import.meta.env.DEV) {
    return children;
  }
  const label = `${name} failed (ref ${reference})`;
  return (
    <>
      <span className={classes.failed} title={error.message ? `${label}: ${error.message}` : label}>
        {children}
      </span>
      <span className={classes.label}>{label}</span>
    </>
  );
}
