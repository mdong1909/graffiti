import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { ActionIcon } from "@mantine/core";
import { XIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./Panes.module.css";

/**
 * The bar over every pane, the same in each so panes read as one family: its icon and name in the
 * text color, a quiet fact after it ("4 files, +189 −23", "zsh in upload-service"), its actions,
 * and Close. `back` shows only on phones, where the pane takes its list's place. Inside a
 * `Placeholder`, a `title` of `undefined` (not known yet) draws a bar at the name's height.
 */
export function PaneHeader({
  icon: PaneIcon,
  color,
  title,
  summary,
  actions,
  onClose,
  back,
  className,
}: {
  icon: Icon;
  /** Tints the icon, as a tool's color. */
  color?: ToolColor | undefined;
  title: string | undefined;
  /** Beside the title, gapped apart, like a dot and its words: wrap words of several nodes in one `<span>`. */
  summary?: ReactNode | undefined;
  actions?: ReactNode | undefined;
  onClose?: (() => void) | undefined;
  /** A Back button to the list, shown on phones only. */
  back?: ReactNode | undefined;
  className?: string | undefined;
}) {
  return (
    <header className={className ? `${classes.head} ${className}` : classes.head}>
      {back && <span className={classes.back}>{back}</span>}
      <span
        className={classes.name}
        data-tinted={color ? true : undefined}
        style={color ? toolColorVars(color) : undefined}
      >
        <PaneIcon size={16} />
        <span className={classes.title}>
          <PlaceholderText width={140}>{title}</PlaceholderText>
        </span>
      </span>
      <span className={classes.summary}>{summary}</span>
      {actions}
      {onClose && (
        <ActionIcon
          className={classes.close}
          size="sm"
          variant="subtle"
          color="gray"
          aria-label={title === undefined ? "Close" : `Close ${title}`}
          onClick={onClose}
        >
          <XIcon size={14} />
        </ActionIcon>
      )}
    </header>
  );
}
