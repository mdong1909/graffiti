import type { ComponentPropsWithRef } from "react";

import classes from "./EditSurface.module.css";

/**
 * Part of a page that stays in front of an `EditVeil` while editing: one raised surface around
 * what can be changed. It reaches out past its contents by its own padding, so they stay exactly
 * where they were before editing started, and its surface fades in alone so nothing inside moves.
 *
 * Render it whether or not the page is being edited, with `active` saying which, so what's inside
 * isn't drawn again when editing starts. Inactive, it's a plain `div` with whatever it's given.
 * `--edit-surface-reach` sets how far it reaches (16px, 10px on phones), and
 * `--edit-surface-ring` and `--edit-surface-ring-color` its ring (1px of a faint accent; a
 * surface that can be dragged takes 1.5px of `--edit-surface-accent` while pointed at), in the
 * page's accent (`PageAccent`).
 */
export function EditSurface({
  active,
  className,
  ...props
}: ComponentPropsWithRef<"div"> & { active: boolean }) {
  const classNames = [active ? classes.surface : null, className].filter(Boolean).join(" ");
  return <div {...props} className={classNames || undefined} />;
}
