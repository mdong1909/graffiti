import { dayNumber } from "@graffiti/shared/time/time.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Text } from "@mantine/core";

import { useNow, useTimeClock } from "../TimeProvider.tsx";

const CLOSE_DAYS = 30;

/** When something ends, and how long is left. The last 30 days are marked, and so is one that's past. */
export const DeadlineCell = ({ date }: { date: Date }) => {
  const now = useNow();
  const { timeZone } = useTimeClock();

  const daysLeft =
    now === null ? null : dayNumber(date.getTime(), timeZone) - dayNumber(now, timeZone);

  return (
    <>
      <Text size="sm">
        {formatDate(date, { day: "numeric", month: "short", year: "numeric", timeZone })}
      </Text>
      {daysLeft !== null && (
        <Text size="xs" c={getColor(daysLeft)}>
          {describeDaysLeft(daysLeft)}
        </Text>
      )}
    </>
  );
};

const getColor = (daysLeft: number) => {
  if (daysLeft < 0) {
    return "var(--mantine-color-red-text)";
  }

  return daysLeft <= CLOSE_DAYS ? "var(--mantine-color-orange-text)" : "dimmed";
};

const describeDaysLeft = (daysLeft: number) => {
  if (daysLeft === 0) {
    return "Today";
  }

  const days = Math.abs(daysLeft) === 1 ? "1 day" : `${Math.abs(daysLeft)} days`;

  return daysLeft < 0 ? `${days} ago` : `${days} left`;
};
