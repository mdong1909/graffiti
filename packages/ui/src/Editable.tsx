import { Tooltip } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import classes from "./Editable.module.css";

/**
 * How editable things look while a page is in edit mode. One look for all of them, so a person
 * can scan the page and see what they can change; `well` unless a sketch is comparing.
 *
 * - `well`: a soft outlined well with a pencil badge on its corner, there at rest.
 * - `lift`: nothing at rest but the pencil; the thing rises onto a card on hover and focus.
 * - `tint`: a tinted field with an outline in the accent, and the pencil.
 */
export type EditableLook = "well" | "lift" | "tint";

const DEFAULT_LOOK: EditableLook = "well";

type Props = {
  /** What it changes, read out by screen readers: "Change photo". */
  label: string;
  /** `round` for things drawn as circles, like an avatar's emoji corner: the pencil, no well. */
  shape?: "box" | "round" | undefined;
  /**
   * Where the pencil sits: on a corner (the bottom right, or a round thing's top right), inline
   * at the `end` of a row of text, or `none` for a frame whose contents say how to edit them.
   */
  badge?: "corner" | "end" | "none" | undefined;
  look?: EditableLook | undefined;
  children: ReactNode;
};

/**
 * Something on the page you can change while editing it: a button with the shared editable
 * look around whatever shows it, opening its own menu or picker. Pass it to `Menu.Target` or
 * `Popover.Target` as is. It takes the page's accent (`PageAccent`), so on a profile it's the
 * owner's color.
 */
export function Editable({
  label,
  shape = "box",
  badge = "corner",
  look = DEFAULT_LOOK,
  children,
  className,
  ...props
}: Props & Omit<ComponentPropsWithRef<"button">, "children">) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        {...props}
        className={className ? `${classes.editable} ${className}` : classes.editable}
        data-look={look}
        data-shape={shape}
      >
        {children}
        {badge === "corner" && <Pencil />}
        {badge === "end" && (
          <PencilSimpleIcon size={13} weight="bold" className={classes.inlinePencil} aria-hidden />
        )}
      </button>
    </Tooltip>
  );
}

/**
 * The same look around a group of controls that already work on their own (a date field, a list
 * of accounts), which a button can't hold.
 */
export function EditableFrame({
  label,
  look = DEFAULT_LOOK,
  children,
  className,
  ...props
}: Omit<Props, "shape" | "badge"> & Omit<ComponentPropsWithRef<"div">, "children">) {
  return (
    <div
      role="group"
      aria-label={label}
      {...props}
      className={className ? `${classes.editable} ${className}` : classes.editable}
      data-look={look}
      data-shape="box"
      data-frame
    >
      {children}
      <Pencil />
    </div>
  );
}

function Pencil() {
  return (
    <span className={classes.badge} aria-hidden>
      <PencilSimpleIcon size={11} weight="bold" />
    </span>
  );
}
