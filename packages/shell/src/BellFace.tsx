import { Indicator, VisuallyHidden } from "@mantine/core";
import { BellIcon } from "@phosphor-icons/react";

import classes from "./BellFace.module.css";

/** The count a bell's pill shows: up to nine, then "9+", so it never outgrows the icon. */
export function bellCount(count: number): string {
  return count > 9 ? "9+" : String(count);
}

/**
 * A notifications bell's face, to put inside the app's own button: the bell, filled while its
 * panel is `opened`, with `count` in a small red pill on its corner, at a status dot's scale so it
 * never outgrows the icon, even at 9+. The button's name is `label` with the count in words:
 * "Notifications, 3 new" for unread items (`countMeans="new"`), "Needs you, 3 waiting" for asks
 * that stay until they're dealt with (`countMeans="waiting"`). What it counts, and the panel it
 * opens, are the app's.
 */
export function BellFace({
  count,
  opened,
  label = "Notifications",
  countMeans = "new",
}: {
  count: number;
  opened: boolean;
  label?: string | undefined;
  countMeans?: "new" | "waiting" | undefined;
}) {
  return (
    <>
      <Indicator
        inline
        // As a block, the bell sits on a line of text and the room under it pushes it up.
        display="inline-flex"
        disabled={count === 0}
        label={bellCount(count)}
        size={12}
        offset={2}
        color="red"
        zIndex={1}
        classNames={{ indicator: classes.count }}
        // The hidden label below says the count in words.
        attributes={{ indicator: { "aria-hidden": true } }}
      >
        <BellIcon size={18} weight={opened ? "fill" : "regular"} aria-hidden />
      </Indicator>
      <VisuallyHidden>{count > 0 ? `${label}, ${count} ${countMeans}` : label}</VisuallyHidden>
    </>
  );
}
