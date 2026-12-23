import type { Icon } from "@phosphor-icons/react";
import type { ElementType, ReactNode } from "react";

import classes from "./Overlay.module.css";

/**
 * The header every dialog and floating panel opens on: its icon, bare, in the text's color; the
 * title and an optional line under it; icon `actions`; then `close`. Its left edge is the
 * overlay's inset, the edge everything under it starts on. `Dialog` and `FloatingPanel` draw one;
 * draw it yourself only in a frame of your own that fills one of them (`ManageAccess`).
 */
export function OverlayHeader({
  icon: HeaderIcon,
  leading,
  title,
  titleId,
  titleComponent: Title = "h2",
  description,
  actions,
  close,
}: {
  icon?: Icon | undefined;
  /** In place of the icon, such as a back button. */
  leading?: ReactNode | undefined;
  title: ReactNode;
  /** The title's id, for the overlay's `aria-labelledby`. */
  titleId?: string | undefined;
  /** What draws the title: an `h2`, or a dialog's own title (`Modal.Title`), which labels it. */
  titleComponent?: ElementType<{
    id?: string | undefined;
    className?: string | undefined;
    children?: ReactNode;
  }>;
  /** A line under the title, when the title doesn't say what it's for. */
  description?: ReactNode | undefined;
  /** Icon buttons before `close`. */
  actions?: ReactNode | undefined;
  /** The close button. */
  close: ReactNode;
}) {
  return (
    <div className={classes.header} data-actions={actions ? true : undefined}>
      {leading ? (
        <div className={classes.leading}>{leading}</div>
      ) : (
        HeaderIcon && <HeaderIcon size={16} className={classes.icon} aria-hidden />
      )}
      <div className={classes.heading}>
        <Title id={titleId} className={classes.title}>
          {title}
        </Title>
        {description && <div className={classes.description}>{description}</div>}
      </div>
      <div className={classes.headerActions}>
        {actions}
        {close}
      </div>
    </div>
  );
}
