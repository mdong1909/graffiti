import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { useNow } from "@graffiti/ui/TimeProvider";
import { Text } from "@mantine/core";

/** In a row. */
export const DueNote = ({ dueOn, isOverdue }: { dueOn: string; isOverdue: boolean }) => {
  const now = useNow();
  const isThisYear = now === null || dueOn.startsWith(String(new Date(now).getUTCFullYear()));

  const day = formatDate(new Date(dueOn), {
    month: "short",
    day: "numeric",
    year: isThisYear ? undefined : "numeric",
    timeZone: "UTC",
  });

  return (
    <Text span size="xs" c={isOverdue ? "var(--mantine-color-red-text)" : "dimmed"}>
      {`${isOverdue ? "Was due" : "Due"} ${day}`}
    </Text>
  );
};
