import { typingLabel } from "@graffiti/shared/presence/person.ts";
import type { PresencePerson } from "@graffiti/shared/presence/person.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import { Tooltip, VisuallyHidden } from "@mantine/core";
import type { CSSProperties } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import { TypingHops } from "./TypingHops.tsx";

import classes from "./Presence.module.css";

/** How many faces show before the rest are +N. */
const TYPING_FACES = 3;

/**
 * Who's typing, where the next message will appear: up to three stacked faces, +N, and one
 * bubble of hops, the same in a direct message, a group, and a page's comments. Names are in the
 * tip and read by screen readers, never drawn. With nobody typing it keeps its height, so the
 * conversation never jumps. People only; an agent's progress draws its own.
 */
export function TypingIndicator({
  people,
  size = 22,
}: {
  /** Who's typing, newest last; each face's initials take their color, with no stroke. */
  people: ReadonlyArray<Pick<PresencePerson, "id" | "name" | "src" | "color">>;
  /** Each face, in pixels; the bubble and its hops scale with it. */
  size?: number;
}) {
  const style: CSSProperties & Record<"--typing-face", string> = { "--typing-face": `${size}px` };
  const hops = <TypingHops size={Math.max(4, Math.round(size * 0.26))} />;
  if (people.length === 0) {
    return (
      <span className={classes.typing} style={style} role="status">
        <span className={classes.bubble} style={{ visibility: "hidden" }} aria-hidden>
          {hops}
        </span>
      </span>
    );
  }
  const label = typingLabel(people);
  return (
    <Tooltip label={label}>
      <span className={classes.typing} style={style} role="status">
        <VisuallyHidden component="span">{label}</VisuallyHidden>
        <OverlapStack
          size={size}
          max={TYPING_FACES}
          items={people.map((person) => ({
            key: person.id,
            name: person.name,
            mark: (
              <AccountAvatar
                name={person.name}
                src={person.src}
                size={size}
                variant="light"
                color="accent"
                className={ACCENT_CLASS}
                style={accentStyle(person.color)}
              />
            ),
          }))}
          aria-hidden
        />
        <span className={classes.bubble}>{hops}</span>
      </span>
    </Tooltip>
  );
}
