import { avatarBadgeSize } from "@graffiti/shared/avatarBadgeSize.ts";
import type { AvatarBadgeKind } from "@graffiti/shared/avatarBadgeSize.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { CSSProperties, ReactNode } from "react";

import classes from "./AvatarBadge.module.css";

/**
 * Something small in an avatar's lower-right corner: a presence dot (`StatusDotOn` draws one), or
 * a logo, like the harness an agent runs in. Every corner badge shares one look: it sits inside the
 * avatar's box, and a notch the badge's shape, 2px bigger all round, is cut out of the avatar with
 * a mask, so the page shows through the gap on any background and nothing is painted around it
 * (`AvatarBadge.module.css`). Its `kind` sets its shape and size (`avatarBadgeSize` in
 * `/ui/avatarBadgeSize`): a `dot` is round, about a fifth of the avatar, and a `logo` sits in a
 * squircle, about a third, so it stays legible. A `change` is round, two fifths of the avatar, and hangs
 * 3px out of the corner, so what a change does to a thing covers less of the thing. The badge fills its corner, so an `<img>` of any
 * size fits. `color` tints a logo drawn in the current color (Phosphor, `simpleIcon`) the way a
 * tool's icon is (`tintText`), so the mark reads as its color in both schemes; never pass a shade
 * of your own.
 *
 * `isFlush` leaves the notch out, for a badge that reads on the avatar's own tint, like the check on
 * someone who has signed: among overlapping avatars the gap looks like an outline.
 *
 * `hidden` keeps the wrapper and drops the badge and notch, so the avatar isn't remounted (and its
 * image refetched) when the badge comes and goes.
 */
export function AvatarBadge({
  avatar,
  badge,
  kind,
  color,
  isFlush = false,
  hidden = false,
  children,
}: {
  /** The avatar's size in pixels, which sets the badge's. */
  avatar: number;
  /** What sits in the corner. */
  badge: ReactNode;
  kind: AvatarBadgeKind;
  /** The color of a logo drawn in the current color, its brand's own. */
  color?: ToolColor | "gray" | undefined;
  /** Draws it straight on the avatar, with no gap around it. */
  isFlush?: boolean | undefined;
  hidden?: boolean | undefined;
  /** The avatar, drawn at `avatar` pixels. */
  children: ReactNode;
}) {
  const style: CSSProperties & Record<"--avatar-badge-size", string> = {
    "--avatar-badge-size": `${avatarBadgeSize(avatar, kind)}px`,
  };
  return (
    <span
      className={classes.badged}
      data-shape={hidden || isFlush ? undefined : kind === "logo" ? "squircle" : "circle"}
      data-hangs={kind === "change" || undefined}
      data-avatar-badge={hidden ? undefined : ""}
      style={style}
    >
      {children}
      {hidden ? null : (
        <span className={classes.badge} style={color ? { color: tintText(color) } : undefined}>
          {badge}
        </span>
      )}
    </span>
  );
}
