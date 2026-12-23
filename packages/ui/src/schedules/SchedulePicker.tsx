import { nextRuns } from "@graffiti/shared/schedules/schedule.ts";
import type { Schedule, ScheduleRepeat } from "@graffiti/shared/schedules/schedule.ts";
import { SERVER_CLOCK, weekdayLabel } from "@graffiti/shared/time/time.ts";
import { Group, Select, Stack, Text, TextInput } from "@mantine/core";
import { CalendarIcon } from "@phosphor-icons/react";

import { ClockTime } from "../ClockTime.tsx";
import { useNow } from "../TimeProvider.tsx";

const REPEATS: ReadonlyArray<{ value: ScheduleRepeat; label: string }> = [
  { value: "hour", label: "Every hour" },
  { value: "day", label: "Every day" },
  { value: "weekday", label: "Weekdays" },
  { value: "week", label: "Weekly" },
];

const MINUTES = ["00", "15", "30", "45"];

// Jan 7, 2024 was a Sunday, so day `n` of that week is weekday `n`.
const DAYS = Array.from({ length: 7 }, (_, day) => ({
  value: String(day),
  label: weekdayLabel(Date.UTC(2024, 0, 7 + day), SERVER_CLOCK, "long"),
}));

/** `Europe/London` as a person names it: London. */
function placeOf(timeZone: string): string {
  return (timeZone.split("/").at(-1) ?? timeZone).replaceAll("_", " ");
}

/**
 * Picks how often something runs and when, in the viewer's own time zone, and shows its next
 * three runs. A weekly schedule adds its day; every hour picks only the minutes past.
 */
export function SchedulePicker({
  value,
  onChange,
  disabled = false,
}: {
  value: Schedule;
  onChange: (schedule: Schedule) => void;
  disabled?: boolean | undefined;
}) {
  const now = useNow();
  const [hour = "09", minute = "00"] = value.at.split(":");
  const upcoming = now === null ? [] : nextRuns(value, now, 3);
  return (
    <Stack gap="sm">
      <Group gap="sm" align="flex-end" wrap="wrap">
        <Select
          label="Repeats"
          value={value.repeat}
          data={REPEATS}
          allowDeselect={false}
          disabled={disabled}
          onChange={(repeat) => {
            const next = REPEATS.find((each) => each.value === repeat)?.value ?? value.repeat;
            onChange({
              ...value,
              repeat: next,
              day: next === "week" ? (value.day ?? 1) : undefined,
            });
          }}
          w={160}
        />
        {value.repeat === "week" ? (
          <Select
            label="On"
            value={String(value.day ?? 1)}
            data={DAYS}
            allowDeselect={false}
            disabled={disabled}
            onChange={(day) => onChange({ ...value, day: Number(day ?? 1) })}
            w={150}
          />
        ) : null}
        {value.repeat === "hour" ? (
          <Select
            label="Minutes past"
            value={MINUTES.includes(minute) ? minute : "00"}
            data={MINUTES.map((each) => ({ value: each, label: `:${each}` }))}
            allowDeselect={false}
            disabled={disabled}
            onChange={(next) => onChange({ ...value, at: `${hour}:${next ?? "00"}` })}
            w={120}
          />
        ) : (
          <TextInput
            label="At"
            type="time"
            value={value.at}
            disabled={disabled}
            onChange={(event) => {
              const at = event.currentTarget.value;
              if (at !== "") {
                onChange({ ...value, at });
              }
            }}
            w={120}
          />
        )}
        <Text size="sm" c="dimmed" pb={8}>
          Your time zone, {placeOf(value.timeZone)}
        </Text>
      </Group>
      <Group gap={8} wrap="wrap">
        <CalendarIcon size={14} color="var(--mantine-color-dimmed)" aria-hidden />
        <Text size="sm" c="dimmed">
          Next:
        </Text>
        {upcoming.map((at) => (
          <Text key={at} size="sm" span>
            <ClockTime at={at} />
          </Text>
        ))}
      </Group>
    </Stack>
  );
}
