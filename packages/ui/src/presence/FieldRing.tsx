import type { PresencePerson } from "@graffiti/shared/presence/person.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import type { ReactNode } from "react";

import { CursorTag } from "./CursorTag.tsx";

import classes from "./Presence.module.css";

/**
 * Wraps any field someone else may be editing: while `person` is set, the field is ringed in
 * their color with their tag and a pencil at its corner. It never locks the field; two people can
 * still type in it. Without `person` it draws the field as it is, so it can wrap a field for good.
 */
export function FieldRing({
  person,
  children,
}: {
  /** Who’s editing it now, or no one. */
  person?: Pick<PresencePerson, "name" | "src" | "color"> | null | undefined;
  /** The field: a Mantine input, or anything with its `.mantine-Input-input`. */
  children: ReactNode;
}) {
  if (!person) {
    return <div className={classes.field}>{children}</div>;
  }
  return (
    <div
      className={`${ACCENT_CLASS} ${classes.field}`}
      style={accentStyle(person.color)}
      data-editing=""
    >
      {children}
      <span className={classes.fieldTag}>
        <CursorTag person={person} editing />
      </span>
    </div>
  );
}
