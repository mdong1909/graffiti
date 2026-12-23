import type { ReactNode } from "react";

import classes from "./parts.module.css";

/**
 * The drawing at the top of a Help topic: the UI it's about, drawn small from `drawings/`, on the
 * canvas. Pictures sit side by side and wrap; `stack` puts them one above the other, for the
 * panel. Inert and hidden from screen readers, since it's a picture and the steps say the same
 * in words.
 */
export function HelpFigure({ stack = false, children }: { stack?: boolean; children: ReactNode }) {
  return (
    <div className={classes.figure} data-stack={stack || undefined} aria-hidden inert>
      {children}
    </div>
  );
}
