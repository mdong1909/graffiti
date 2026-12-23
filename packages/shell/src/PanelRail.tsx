import { StatusDot } from "@graffiti/ui/StatusDot";
import { ActionIcon, Tooltip } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";

import classes from "./Panes.module.css";

/** A pane the rail opens and closes. */
export interface RailPane {
  id: string;
  label: string;
  icon: Icon;
  /** Something new while it's closed, like a browser that opened a tab. */
  dot?: boolean | undefined;
}

/**
 * A button per pane down the page's edge. An open pane's button is tinted and a closed one with
 * something new gets a dot, so the rail is also a status. `PaneSplit` draws one; use it alone only
 * for panes laid out some other way.
 */
export function PanelRail({
  panes,
  open,
  onToggle,
  label = "Panes",
}: {
  panes: ReadonlyArray<RailPane>;
  /** The open panes' ids. */
  open: ReadonlyArray<string>;
  onToggle: (id: string) => void;
  label?: string | undefined;
}) {
  return (
    <nav className={classes.rail} aria-label={label}>
      {panes.map(({ id, label: name, icon: PaneIcon, dot }) => {
        const on = open.includes(id);
        return (
          <Tooltip key={id} label={name} position="left">
            <ActionIcon
              className={classes.railButton}
              size={34}
              variant={on ? "light" : "subtle"}
              {...(!on && { color: "gray" })}
              aria-label={name}
              aria-pressed={on}
              onClick={() => onToggle(id)}
            >
              <PaneIcon size={18} />
              {dot && !on && (
                <span className={classes.railDot}>
                  <StatusDot color="blue" size={7} />
                </span>
              )}
            </ActionIcon>
          </Tooltip>
        );
      })}
    </nav>
  );
}
