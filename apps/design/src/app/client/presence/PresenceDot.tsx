import { useOnline } from "@graffiti/client/presence/useOnline.ts";
import { CalendarDate } from "@graffiti/ui/CalendarDate";
import { Text } from "@mantine/core";
import { fbs } from "fbtee";

/** Mantine's avatar sizes in pixels, for avatars sized by name. */
const NAMED_SIZES = new Map([
  ["xs", 16],
  ["sm", 26],
  ["md", 38],
  ["lg", 56],
  ["xl", 84],
]);

export function avatarPixels(size: number | string): number {
  return typeof size === "number" ? size : (NAMED_SIZES.get(size) ?? 28);
}

/**
 * "Online now", "Idle", or "Active yesterday", after a handle: the words the dot stands for, for
 * anyone who can't tell the colors apart or doesn't see them, in days as a profile's Last online
 * says them (`CalendarDate`), never a time. `offlineOnly` beside an avatar whose dot already says
 * online or idle (its tip says it in words), so presence shows once: only the day, which no dot
 * shows.
 */
export function PresenceText({
  username,
  offlineOnly = false,
}: {
  username: string;
  offlineOnly?: boolean;
}) {
  const online = useOnline(username);
  if (offlineOnly && (online?.status === "online" || online?.status === "idle")) {
    return null;
  }
  if (online?.status === "online") {
    return (
      <Text span inherit>
        <fbt desc="After someone's handle in a hover card: they're using Graffiti right now">
          Online now
        </fbt>
      </Text>
    );
  }
  if (online?.status === "idle") {
    return (
      <Text span inherit>
        <fbt desc="After someone's handle in a hover card: Graffiti is open but they aren't using it">
          Idle
        </fbt>
      </Text>
    );
  }
  if (!online?.lastActiveAt) {
    return null;
  }
  const day = (
    <CalendarDate
      at={online.lastActiveAt}
      verb={fbs(
        "Last online",
        "Before the day someone was last online, in the tip on their hover card",
      )}
      sentence
    />
  );
  return (
    <Text span inherit>
      <fbt desc="After someone's handle in a hover card: the day they were last active, like Active yesterday">
        Active <fbt:param name="day">{day}</fbt:param>
      </fbt>
    </Text>
  );
}
