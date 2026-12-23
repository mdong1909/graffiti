import { BRAND_COLOR, toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { BrandColor, ToolColor } from "@graffiti/shared/theme/color.ts";
import type { ReactNode } from "react";

import classes from "./NumberedSteps.module.css";

/**
 * Steps to follow in order, each led by its number in a round tint of `color`, so the order shows
 * at a glance and a set of steps reads as part of whatever it's about (a guide's own color). A
 * step is a sentence or two that names keys with `KeyCaps` and controls with `ControlLabel`, so
 * it matches what's on screen. An ordered list, so screen readers count the steps too.
 */
export function NumberedSteps({
  color = BRAND_COLOR,
  steps,
}: {
  color?: ToolColor | BrandColor | undefined;
  steps: ReadonlyArray<ReactNode>;
}) {
  return (
    <ol className={classes.steps} style={toolColorVars(color)}>
      {steps.map((step, index) => (
        // Steps are written in order and never move, so their place is their identity.
        <li key={index} className={classes.step}>
          <span className={classes.number} aria-hidden>
            {index + 1}
          </span>
          <span className={classes.text}>{step}</span>
        </li>
      ))}
    </ol>
  );
}
