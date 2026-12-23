import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./drawings.module.css";

/**
 * A sidebar or menu row drawn small: an icon and a label, dimmed, `current` highlighted with its
 * icon in `color`, or `lifted` off the list mid-drag with a handle before it.
 */
export function MiniRow({
  icon: IconComponent,
  label,
  color,
  state,
  lead,
}: {
  icon: Icon;
  label: string;
  color?: ToolColor | undefined;
  state?: "current" | "lifted" | undefined;
  /** Something before the icon, like a drag handle. */
  lead?: ReactNode | undefined;
}) {
  return (
    <div
      className={classes.row}
      data-state={state}
      style={color ? toolColorVars(color) : undefined}
    >
      {lead}
      <IconComponent size={14} />
      <span className={classes.rowLabel}>{label}</span>
    </div>
  );
}
