import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";

import classes from "./drawings.module.css";

/** A tool search is scoped to, as search draws it: its icon and name on its tint. */
export function ScopeChip({
  icon: IconComponent,
  label,
  color,
  selected = false,
}: {
  icon: Icon;
  label: string;
  /** The tool's color; Graffiti's spruce for a tool without one. */
  color?: ToolColor | undefined;
  selected?: boolean | undefined;
}) {
  return (
    <span
      className={classes.scopeChip}
      data-selected={selected || undefined}
      style={toolColorVars(color)}
    >
      <IconComponent size={11} />
      {label}
    </span>
  );
}
