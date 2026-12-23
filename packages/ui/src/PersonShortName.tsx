import { firstName } from "@graffiti/shared/firstName.ts";
import { Text, Tooltip, VisuallyHidden } from "@mantine/core";
import type { ReactNode } from "react";

import { AccountAvatar } from "./AccountAvatar.tsx";
import { StatusDotOn } from "./StatusDot.tsx";

import classes from "./PersonShortName.module.css";

/**
 * Whether someone is here now: active and idle draw a dot, offline draws none. `away` is the old
 * name for idle.
 */
export type PersonPresence = "active" | "idle" | "offline" | /** @deprecated Use `idle`. */ "away";

/** The face beside a short name, the size of a thread's or a strip's avatars. */
const FACE_SIZE = 20;

const PRESENCE_WORDS: Record<PersonPresence, string | null> = {
  active: "active",
  idle: "idle",
  away: "idle",
  offline: null,
};

type PersonShortNameProps = {
  /** Their full name, which the tip and screen readers say. */
  name: string;
  /** Their photo for the default face; initials without one. */
  src?: string | null | undefined;
  /** Their face, 20px, instead of `AccountAvatar`, for an app whose avatars add more. */
  avatar?: ReactNode;
  /** A teal dot while they're active, an amber one and a dimmed name while they're idle. */
  presence?: PersonPresence | undefined;
  /** A dimmed name for someone here but idle, whose face shows it with `AccountAvatar`'s `here`. */
  idle?: boolean | undefined;
  /**
   * The tip on hover. Their full name by default, with their presence when it's given; `null`
   * for none, inside something that names them already, like a hover card.
   */
  tip?: ReactNode;
};

/**
 * Someone's face and first name, for a strip of people where a full name would crowd it, like
 * who's viewing a page. Their full name is in the tip and read by screen readers.
 */
export function PersonShortName({
  name,
  src = null,
  avatar,
  presence = "offline",
  idle = false,
  tip,
}: PersonShortNameProps) {
  const words = PRESENCE_WORDS[presence];
  const label = tip === undefined ? (words ? `${name} is ${words}` : name) : tip;
  const short = (
    <span className={classes.root}>
      <StatusDotOn
        color={presence === "idle" || presence === "away" ? "yellow" : "teal"}
        avatar={FACE_SIZE}
        hidden={presence === "offline"}
      >
        {avatar ?? <AccountAvatar name={name} src={src} size={FACE_SIZE} />}
      </StatusDotOn>
      <Text
        span
        size="xs"
        fw={500}
        {...((idle || presence === "idle" || presence === "away") && { c: "dimmed" })}
        className={classes.name}
        aria-hidden
      >
        {firstName(name)}
      </Text>
      <VisuallyHidden component="span">{name}</VisuallyHidden>
    </span>
  );
  return label === null ? short : <Tooltip label={label}>{short}</Tooltip>;
}
