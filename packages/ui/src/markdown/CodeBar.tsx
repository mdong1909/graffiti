import type { ReactNode } from "react";

import classes from "./pierre.module.css";

/** The bar at the bottom of long code, holding Show all or Show less. */
export function CodeBar({
  faded,
  overlay,
  children,
}: {
  /** Fades the code out above it. */
  faded?: boolean | undefined;
  /** Laid over the code (Show all), rather than after it. */
  overlay?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <div
      className={`${classes.bar} ${classes.chrome}`}
      data-faded={faded || undefined}
      data-overlay={overlay || undefined}
    >
      {children}
    </div>
  );
}
