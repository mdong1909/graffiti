import type { ReactionGroup } from "@graffiti/shared/reactions.ts";
import type { ReactNode } from "react";

import { ControlNote } from "./ControlNote.tsx";
import { ReactionChip } from "./ReactionChip.tsx";
import type { ReactionRenderers, ReactionVariant } from "./ReactionChip.tsx";

import classes from "./Reactions.module.css";

/**
 * Where the add button goes in a row of reactions:
 *
 * - `before` the chips, after whatever starts the line (a post's Reply), so it never moves as
 *   reactions arrive. It shows on hover or focus.
 * - `after` the chips, under a story. With chips beside it at `sm` it always shows.
 * - `float`: over the end of what's before the row, on a line of text like activity, so a line
 *   nobody reacted to takes no room. It shows on hover, never on touch screens.
 */
export type ReactionAddPlacement = "before" | "after" | "float";

/**
 * A row of reactions: a chip per emoji (`ReactionChip`), the app's add button where `addAt` says
 * (`add` draws it, usually as a `ReactionAddButton`, given whether it should always show), and why the last click failed. Put the row inside an
 * element with the global `reactions-hover` class, which shows the add button on hover.
 */
export function ReactionChips({
  groups,
  viewer,
  size = "sm",
  variant,
  add,
  always = false,
  addAt = "after",
  error = null,
  onToggle,
  ...renderers
}: {
  groups: ReadonlyArray<ReactionGroup>;
  /** The viewer's username, or `null` when nobody is signed in. */
  viewer: string | null;
  size?: "xs" | "sm" | undefined;
  variant?: ReactionVariant | undefined;
  /** The add button, if the viewer can add one. */
  add?: ((options: { always: boolean }) => ReactNode) | undefined;
  /**
   * Keeps the add button in sight. Without it, a row nobody has reacted to takes no room, and its
   * add button floats over the end of what's above it on hover or focus.
   */
  always?: boolean | undefined;
  addAt?: ReactionAddPlacement | undefined;
  error?: string | null | undefined;
  onToggle: (emoji: string) => void;
} & ReactionRenderers) {
  const chips = groups.map((group) => (
    <ReactionChip
      key={group.emoji}
      group={group}
      viewer={viewer}
      size={size}
      variant={variant}
      onToggle={() => onToggle(group.emoji)}
      {...renderers}
    />
  ));
  const button = add?.({
    always: always || (addAt === "after" && size === "sm" && groups.length > 0),
  });
  return (
    <div
      className={classes.row}
      data-size={size}
      data-variant={variant}
      data-add={addAt}
      data-empty={groups.length === 0 || undefined}
      data-collapsed={(groups.length === 0 && addAt === "after" && !always) || undefined}
    >
      {addAt === "before" && button}
      {chips}
      {addAt !== "before" && button}
      <ControlNote size="xs">{error}</ControlNote>
    </div>
  );
}
