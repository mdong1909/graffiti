import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { TimeOfDayIcon } from "@graffiti/ui/people/TimeOfDayIcon";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Tooltip, UnstyledButton } from "@mantine/core";

import { formatTime } from "../../shared/timezone.ts";
import { openTimeConverter } from "./openTimeConverter.ts";

/**
 * Someone's local time with a time-of-day icon, e.g. "☀ 3:42 PM Singapore Time". Clicking
 * it opens a converter between your time and theirs. Server markup (and zones the browser
 * can't resolve) show just the zone name.
 *
 * `withName={false}` drops the zone name, for lists that name the zones elsewhere. Among a page's
 * facts, use `ZoneClock`.
 */
export function LocalTime({
  timeZone,
  withName = true,
  iconSize = 16,
}: {
  timeZone: TimeZone;
  withName?: boolean;
  iconSize?: number;
}) {
  const when = useNow();
  const clock = useTimeClock();
  const time = when !== null && timeZone.iana ? formatTime(timeZone.iana, when, clock) : null;

  const text = !time ? timeZone.name : withName ? `${time} ${timeZone.name}` : time;
  const icon = (
    // One line tall, so the icon stays beside the first line when a narrow column wraps it.
    <span style={{ display: "flex", alignItems: "center", flexShrink: 0, height: "1lh" }}>
      <TimeOfDayIcon iana={timeZone.iana} size={iconSize} />
    </span>
  );
  const content = (
    <>
      {icon}
      <span style={{ minWidth: 0 }}>{text}</span>
    </>
  );
  const layout = {
    display: "inline-flex",
    alignItems: "flex-start",
    gap: iconSize >= 16 ? 10 : 4,
    verticalAlign: "bottom",
    maxWidth: "100%",
  } as const;
  if (!timeZone.iana) {
    return <span style={layout}>{content}</span>;
  }
  return (
    <Tooltip label={`${timeZone.name} (${timeZone.offset}). Click to compare with your time.`}>
      <UnstyledButton
        component="span"
        role="button"
        tabIndex={0}
        onClick={(event) => {
          // Rows and cards around a time are often links; the time opens its own dialog.
          event.preventDefault();
          event.stopPropagation();
          openTimeConverter(timeZone);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openTimeConverter(timeZone);
          }
        }}
        style={{ ...layout, color: "inherit", font: "inherit", cursor: "pointer" }}
      >
        {content}
      </UnstyledButton>
    </Tooltip>
  );
}
