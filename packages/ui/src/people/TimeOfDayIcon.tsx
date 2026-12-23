import { WORKING_HOURS } from "@graffiti/shared/people/timeZone.ts";
import { wallClock } from "@graffiti/shared/time/time.ts";
import { Box } from "@mantine/core";
import { ClockIcon, MoonIcon, SunHorizonIcon, SunIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { useNow } from "../TimeProvider.tsx";

/** Parts of the day by local minutes, each with the icon shown beside a local time. */
const DAY_PARTS: Array<{ until: number; label: string; icon: Icon; color: string }> = [
  { until: 6 * 60, label: "Night", icon: MoonIcon, color: "var(--mantine-color-blue-3)" },
  {
    until: WORKING_HOURS.WORK_START,
    label: "Morning",
    icon: SunHorizonIcon,
    color: "var(--mantine-color-orange-4)",
  },
  {
    until: WORKING_HOURS.WORK_END,
    label: "Working hours",
    icon: SunIcon,
    color: "var(--mantine-color-yellow-5)",
  },
  {
    until: 22 * 60,
    label: "Evening",
    icon: SunHorizonIcon,
    color: "var(--mantine-color-orange-4)",
  },
  { until: 24 * 60, label: "Night", icon: MoonIcon, color: "var(--mantine-color-blue-3)" },
];

/**
 * Night, morning, working hours or evening in `iana` at `at` (now when omitted), as a small
 * icon. A plain clock until the browser's clock is known.
 */
export function TimeOfDayIcon({
  iana,
  at,
  size = 16,
}: {
  iana: string | null;
  at?: number;
  /** Pixels, or any CSS length, like "1em" to match the text beside it. */
  size?: number | string;
}) {
  const now = useNow();
  const when = at ?? now;
  const minutes = when !== null && iana ? wallClock(when, iana).minutes : null;
  const part = minutes === null ? null : DAY_PARTS.find((candidate) => minutes < candidate.until);
  const style = { flexShrink: 0, display: "block" };
  if (!part) {
    return <ClockIcon size={size} style={style} color="var(--mantine-color-dimmed)" />;
  }
  return (
    <Box component="span" title={part.label} style={{ display: "inline-flex", flexShrink: 0 }}>
      <part.icon size={size} weight="fill" color={part.color} aria-label={part.label} />
    </Box>
  );
}
