import { firstName } from "@graffiti/shared/firstName.ts";
import type { PresencePerson } from "@graffiti/shared/presence/person.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import { PencilSimpleIcon } from "@phosphor-icons/react";

import { AccountAvatar } from "../AccountAvatar.tsx";

import classes from "./Presence.module.css";

/**
 * Someone's face and first name on their color, flat: the tag under a `RemoteCursor`, above a
 * `RemoteCaret`, and at a `FieldRing`'s corner. Idle folds it to the face alone, so a pointer
 * left where it was stops naming them until they move.
 */
export function CursorTag({
  person,
  idle = false,
  label,
  editing = false,
}: {
  person: Pick<PresencePerson, "name" | "src" | "color">;
  idle?: boolean;
  /** Words instead of their first name, like "Tomás is editing". */
  label?: string;
  /** A pencil after the name, for someone editing a field (`FieldRing`, `LiveDraft`). */
  editing?: boolean;
}) {
  return (
    <span
      className={`${ACCENT_CLASS} ${classes.tag}`}
      style={accentStyle(person.color)}
      data-idle={idle || undefined}
    >
      {/* White with initials in their color, so the face reads on the tag's fill. */}
      <AccountAvatar name={person.name} src={person.src} size={16} variant="white" color="accent" />
      <span className={classes.tagName}>
        {label ?? firstName(person.name)}
        {editing && (
          <PencilSimpleIcon size={10} weight="bold" className={classes.tagPencil} aria-hidden />
        )}
      </span>
    </span>
  );
}
