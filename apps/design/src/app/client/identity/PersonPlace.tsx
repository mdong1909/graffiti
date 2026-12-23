import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { PersonPlace as SharedPersonPlace } from "@graffiti/ui/people/PersonPlace";

import { openTimeConverter } from "./openTimeConverter.ts";

/**
 * Where someone is and their local time: `@graffiti/ui/people`'s `PersonPlace`, whose time opens
 * Graffiti's converter between their time and yours. Their hover card shows it among its facts. Pass
 * `undefined` for what isn't known yet, inside a `Placeholder`.
 */
export function PersonPlace({
  location,
  timeZone,
}: {
  location: string | null | undefined;
  timeZone: TimeZone | null | undefined;
}) {
  return (
    <SharedPersonPlace
      location={location}
      timeZone={timeZone}
      onCompareTime={timeZone?.iana ? () => openTimeConverter(timeZone) : undefined}
    />
  );
}
