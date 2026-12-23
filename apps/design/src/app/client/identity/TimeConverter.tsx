import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { wallClock } from "@graffiti/shared/time/time.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { TimeOfDayIcon } from "@graffiti/ui/people/TimeOfDayIcon";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Group, Stack, Text, TextInput } from "@mantine/core";
import { ClockIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { differenceFromViewer, instantFor } from "../../shared/timezone.ts";
import { closeTimeConverter, useTimeConverter } from "./openTimeConverter.ts";

function ConverterRow({
  label,
  iana,
  at,
  viewerDate,
  onChange,
}: {
  label: string;
  iana: string;
  at: number;
  viewerDate: string;
  onChange: (instant: number) => void;
}) {
  const clock = wallClock(at, iana);
  const shift = Math.sign(clock.date.localeCompare(viewerDate));
  const change = (date: string, time: string) => {
    const instant = instantFor(date, time, iana);
    if (instant !== null) {
      onChange(instant);
    }
  };
  return (
    <Stack gap={6}>
      <Group gap={8} wrap="nowrap">
        <TimeOfDayIcon iana={iana} at={at} />
        <Text size="sm" fw={500}>
          {label}
        </Text>
        {shift !== 0 && (
          <Text size="xs" c="dimmed">
            {shift > 0 ? "next day" : "previous day"}
          </Text>
        )}
      </Group>
      <Group gap="xs" wrap="nowrap">
        <TextInput
          type="time"
          aria-label={`${label} time`}
          value={clock.time}
          onChange={(event) => change(clock.date, event.currentTarget.value)}
          flex={1}
        />
        <TextInput
          type="date"
          aria-label={`${label} date`}
          value={clock.date}
          onChange={(event) => change(event.currentTarget.value, clock.time)}
          flex={1}
        />
      </Group>
    </Stack>
  );
}

/**
 * Your time and theirs side by side; change either and the other follows. There's one for the
 * whole app (`AppProviders`), which any time opens with `openTimeConverter`: a dialog drawn beside
 * the time would go with the hover card or list row the time is in.
 */
export function TimeConverter() {
  const converter = useTimeConverter();
  const iana = converter?.timeZone.iana;
  return (
    converter &&
    iana && <ConverterDialog timeZone={converter.timeZone} iana={iana} opened={converter.opened} />
  );
}

function ConverterDialog({
  timeZone,
  iana,
  opened,
}: {
  timeZone: TimeZone;
  iana: string;
  opened: boolean;
}) {
  const now = useNow();
  const [picked, setPicked] = useState<number | null>(null);
  // The dialog only opens in the browser, where the clock is always known.
  const at = picked ?? now ?? 0;
  const viewerZone = useTimeClock().timeZone;
  const viewerDate = wallClock(at, viewerZone).date;
  return (
    <Dialog
      opened={opened}
      onClose={() => {
        closeTimeConverter();
        setPicked(null);
      }}
      icon={ClockIcon}
      title={`${timeZone.name} (${timeZone.offset})`}
      note={differenceFromViewer(iana, at, viewerZone) ?? "Same time as you"}
      footer={
        picked !== null && (
          <Button variant="default" onClick={() => setPicked(null)}>
            Now
          </Button>
        )
      }
    >
      <FormSection>
        <ConverterRow
          label="Your time"
          iana={viewerZone}
          at={at}
          viewerDate={viewerDate}
          onChange={setPicked}
        />
        <ConverterRow
          label={timeZone.name}
          iana={iana}
          at={at}
          viewerDate={viewerDate}
          onChange={setPicked}
        />
      </FormSection>
    </Dialog>
  );
}
