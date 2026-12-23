import type { ReactNode } from "react";

import classes from "./ControlLabel.module.css";

/**
 * A button, menu item, or setting named in a sentence, drawn as a small bordered label with its
 * icon, the way it reads on screen: "Click <ControlLabel icon={<PushPinIcon size={12} />}>Pin</ControlLabel>".
 * Use it in guides and steps wherever text tells someone what to press, so they can match it at a
 * glance; keys pressed are `KeyCaps`. Write the label exactly as the control says it.
 */
export function ControlLabel({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={classes.label}>
      {icon}
      <span>{children}</span>
    </span>
  );
}
