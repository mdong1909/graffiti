import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { ClockIcon, MapPinIcon } from "@phosphor-icons/react";

import { PlaceholderText, usePlaceholder } from "../loading/Placeholder.tsx";
import { PageFact } from "../PageFact.tsx";
import { PersonPlaceLine } from "./PersonPlaceLine.tsx";
import { PersonTimeLine } from "./PersonTimeLine.tsx";

import classes from "./PersonPlace.module.css";

/**
 * Where someone is and what time it is there, as two lines on one icon column: their country's
 * flag and the place ("Austin, United States", or "Japan" with a quieter "Remote" after it for
 * someone who works remotely, since that's how they work and not where), then their time of day
 * and their time ended by how far ahead or behind the reader they are (`ZoneTime`: "6:19 PM
 * [15h ahead]"), with their zone's name in the time's tip, since the place line already says
 * where they are. A line with nothing known is left out. Inside a `Placeholder`, a prop passed as
 * `undefined` (not known yet) is its line with a bar; leave it out to not show it.
 */
export function PersonPlace(props: {
  /** Workday's location, such as "Remote - Japan" or "Austin - 405 Comal". */
  location?: string | null | undefined;
  timeZone?: TimeZone | null | undefined;
  /** Makes the time a button, such as one that opens a converter between their time and yours. */
  onCompareTime?: (() => void) | undefined;
}) {
  const { location, timeZone, onCompareTime } = props;
  const placeholder = usePlaceholder();
  const pending = (fact: "location" | "timeZone") =>
    placeholder && fact in props && props[fact] === undefined;
  return (
    <div className={classes.place}>
      {location ? (
        <PersonPlaceLine location={location} />
      ) : (
        pending("location") && (
          <PageFact icon={MapPinIcon}>
            <PlaceholderText width={140} />
          </PageFact>
        )
      )}
      {timeZone ? (
        <PersonTimeLine timeZone={timeZone} onCompare={onCompareTime} />
      ) : (
        pending("timeZone") && (
          <PageFact icon={ClockIcon}>
            <PlaceholderText width={200} />
          </PageFact>
        )
      )}
    </div>
  );
}
