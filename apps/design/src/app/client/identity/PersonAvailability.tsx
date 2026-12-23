// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { ClockTime } from "@graffiti/ui/ClockTime";
import { Pending } from "@graffiti/ui/loading/Pending";
import { PageFact } from "@graffiti/ui/PageFact";
import { useNow } from "@graffiti/ui/TimeProvider";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useRequest, useView } from "react-fate";

import { CONCEPTS } from "../concepts.ts";
import { PersonAvailabilityView } from "./views.ts";

function AvailabilityLine({ username, now }: { username: string; now: number }) {
  const { person: ref } = useRequest({ person: { id: username, view: PersonAvailabilityView } });
  const person = useView(PersonAvailabilityView, ref ?? undefined);
  const result = person?.availability;
  // Someone on leave has an empty calendar, which isn't the same as being free.
  if (person?.isOnLeave || !result || result.status !== "ok" || result.data.status === "unknown") {
    return null;
  }
  const { data } = result;
  const until = data.until ? Date.parse(data.until) : null;
  // The stretch it describes ended since it was read: say nothing rather than something stale.
  if (until !== null && until <= now) {
    return null;
  }
  const state = data.status === "busy" ? "Busy" : "Free";
  const text =
    until === null ? (
      `${state} for the next week`
    ) : (
      <>
        {state} until <ClockTime at={until} verb={`${state} until`} sentence focusable />
      </>
    );
  return (
    // The calendar's icon, not a green or red dot: the avatar's dot already says whether they're
    // online, and a second dot beside it read as presence.
    <PageFact icon={CONCEPTS.availability.icon} title="From their Google Calendar’s free/busy">
      {text}
    </PageFact>
  );
}

/**
 * Whether someone's busy right now by their Google Calendar (free/busy only, no event details),
 * in the viewer's time. It loads on its own, so the card or page around it never waits, and
 * shows nothing while they're on leave, when they or their calendar can't be read, or when the MCP
 * portal isn't connected. Browser only: the page's server-rendered snapshot doesn't hold it, and
 * reading a calendar takes seconds no page should wait for.
 */
export function PersonAvailability({ username }: { username: string }) {
  // Nothing while server rendering and hydrating. Re-reads "until" as minutes pass; the server's
  // answer itself is at most five minutes old.
  const hydrated = useHydrated();
  const now = useNow();
  if (!hydrated || now === null) {
    return null;
  }
  return (
    <QuietErrorBoundary name="PersonAvailability" fallback={null} resetKey={username}>
      <Pending detail="none" fallback={null}>
        <AvailabilityLine username={username} now={now} />
      </Pending>
    </QuietErrorBoundary>
  );
}
