import { Paper } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ComponentProps, ReactNode } from "react";

import { Mark } from "./Mark.tsx";

import classes from "./TourCard.module.css";

/**
 * The card every tour shows, so they all match, on a bordered `Paper` with the shadow floating
 * layers get: a line of text and its actions, with a title
 * above for a step that needs one. Spotlight steps add their place in the tour as `head`, an
 * ending adds a `lead` mark, and anything else the card holds goes between the text and the
 * actions. A card with neither title nor `children` keeps its actions on the text's row.
 * Where the card sits is the caller's: pass `className` and `style` to place it.
 */
export function TourCard({
  head,
  title,
  titleId,
  lead: Lead,
  text,
  actions,
  children,
  announced = false,
  className,
  ...props
}: {
  /** Above everything, like the tour's pips and close button. */
  head?: ReactNode | undefined;
  title?: ReactNode | undefined;
  /** The title's id, for the card's `aria-labelledby`. */
  titleId?: string | undefined;
  /** A mark beside the title, for a card that sums up rather than points at something. */
  lead?: Icon | undefined;
  text: ReactNode;
  actions?: ReactNode | undefined;
  children?: ReactNode | undefined;
  /**
   * Has screen readers read the title and text whenever they change, for a tour that keeps one
   * card, and the focus in it, for every step.
   */
  announced?: boolean | undefined;
} & Omit<ComponentProps<"div">, "title" | "children">) {
  const inline = !title && !children && !head;
  return (
    <Paper
      withBorder
      radius="lg"
      shadow="lg"
      {...props}
      className={className ? `${classes.card} ${className}` : classes.card}
      data-inline={inline || undefined}
    >
      {head}
      <div
        className={classes.copy}
        data-lead={Lead ? true : undefined}
        aria-live={announced ? "polite" : undefined}
        aria-atomic={announced || undefined}
      >
        {Lead && (
          <span className={classes.leadIcon}>
            <Mark color="teal" icon={Lead} size="md" />
          </span>
        )}
        {title && (
          <h2 id={titleId} className={classes.title}>
            {title}
          </h2>
        )}
        <p className={classes.text}>{text}</p>
      </div>
      {children}
      {actions && <div className={classes.actions}>{actions}</div>}
    </Paper>
  );
}
