import { DEVICE_FACTS } from "@graffiti/shared/feedback/feedback.ts";
import type { FeedbackDevice } from "@graffiti/shared/feedback/feedback.ts";

import classes from "./Composer.module.css";

/** Every device fact sent, in a grid of label and value, as the expanded Device line lists them. */
export function FeedbackDeviceFacts({ device }: { device: FeedbackDevice }) {
  return (
    <div className={classes.factGrid}>
      {DEVICE_FACTS.flatMap(([id, label]) => {
        const value = device.facts[id];
        return value
          ? [
              <span key={`${id}-label`} className={classes.factLabel}>
                {label}
              </span>,
              <span key={id}>{value}</span>,
            ]
          : [];
      })}
    </div>
  );
}
