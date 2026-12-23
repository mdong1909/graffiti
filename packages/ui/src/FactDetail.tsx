import type { ReactNode } from "react";

import classes from "./FactDetail.module.css";

/**
 * What only adds to a fact's value, quieter than it: how far ahead someone's time is, or that they
 * work remotely. It follows the value inside its `PageFact`, or with `below` has a line of its own
 * under the value's words, for more than fits beside a name. Never a badge, which would read as
 * the louder of the two.
 *
 * ```tsx
 * <PageFact icon={ClockIcon}>
 *   4:00 PM<FactDetail>7h ahead</FactDetail>
 * </PageFact>
 * ```
 */
export function FactDetail({
  below = false,
  children,
}: {
  /** On its own line under a `FactGrid` value, starting where the value's words do. */
  below?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <span className={classes.detail} data-below={below || undefined}>
      {children}
    </span>
  );
}
