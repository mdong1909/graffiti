import type { ReactNode } from "react";

import classes from "./CenteredPage.module.css";

/**
 * A page whose content stands in the middle of the space below the header: every error screen
 * (`ErrorView`) and an app's fallback for a page with nothing to show. Inside the frame it fills
 * what `<main>` has left; under a full-screen layout, the window. A section's failure stays in
 * its section instead.
 */
export function CenteredPage({ children }: { children: ReactNode }) {
  return <div className={classes.page}>{children}</div>;
}
