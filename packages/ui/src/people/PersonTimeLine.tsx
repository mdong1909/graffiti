import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";

import { PageFact } from "../PageFact.tsx";
import { TimeOfDayIcon } from "./TimeOfDayIcon.tsx";
import { ZoneTime } from "./ZoneTime.tsx";

/**
 * What time it is where someone is, led by their time of day and ended by how far ahead or behind
 * the reader they are. `PersonPlace` draws it under where they are; on its own it's a fact's value.
 */
export function PersonTimeLine({
  timeZone,
  compare,
  onCompare,
}: {
  timeZone: TimeZone;
  /** How it says how far off the reader's time it is (`ZoneTime`): `detail` among a page's facts. */
  compare?: "badge" | "detail" | "own" | undefined;
  onCompare?: (() => void) | undefined;
}) {
  return (
    <PageFact mark={<TimeOfDayIcon iana={timeZone.iana} />}>
      <ZoneTime timeZone={timeZone} compare={compare} onCompare={onCompare} />
    </PageFact>
  );
}
