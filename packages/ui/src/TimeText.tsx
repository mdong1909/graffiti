import { Tooltip } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";

import classes from "./RelativeTime.module.css";

/**
 * What every time draws (`RelativeTime`, `CalendarDate`, `ClockTime`): its label in a `<time>`,
 * the tip on hover and focus, and the link when it has `href`. In a sentence it takes the
 * sentence's size and color; anywhere else it's extra small, regular, and tabular, in its `tone`.
 *
 * On a line short of room `suffix` goes first, before anything beside it is cut, and the mark and
 * label are always whole.
 */
export function TimeText({
  at,
  label,
  tip,
  sentence,
  href,
  focusable,
  icon: MarkIcon,
  suffix,
  tone = "dimmed",
}: {
  at: number;
  label: string;
  /** The mark before the label, which says what kind of time it is. */
  icon?: Icon | undefined;
  /** A word after the label that a line short of room can leave out: "ago". */
  suffix?: string | undefined;
  /** `fresh` is full ink, for what just happened; `late` is red, for what's past due. */
  tone?: "dimmed" | "fresh" | "late" | undefined;
  /** Said on hover and focus: what it's of and the exact time. Rendered only in the browser. */
  tip: string;
  sentence: boolean;
  href: string | undefined;
  focusable: boolean;
}) {
  const shrinks = suffix === undefined ? undefined : "";
  const time = (
    <time
      className={classes.time}
      data-form={sentence ? "sentence" : "list"}
      data-tone={tone}
      data-shrinks={shrinks}
      dateTime={new Date(at).toISOString()}
      tabIndex={focusable && !href ? 0 : undefined}
    >
      <span className={classes.words}>
        {MarkIcon && <MarkIcon size={14} className={classes.mark} aria-hidden />}
        {label}
      </span>
      {suffix && <> {suffix}</>}
    </time>
  );
  return (
    <Tooltip label={tip} openDelay={300} events={{ hover: true, focus: true, touch: false }}>
      {href ? (
        <a href={href} className={classes.link} data-shrinks={shrinks}>
          {time}
        </a>
      ) : (
        time
      )}
    </Tooltip>
  );
}
