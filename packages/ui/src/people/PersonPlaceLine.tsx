/// <reference types="fbtee/ReactTypes.d.ts" />

import { parseLocation, placeLabel } from "@graffiti/shared/people/location.ts";
import { MapPinIcon } from "@phosphor-icons/react";

import { FactDetail } from "../FactDetail.tsx";
import { PageFact } from "../PageFact.tsx";
import { CountryFlag } from "./CountryFlag.tsx";

import classes from "./PersonPlace.module.css";

/**
 * Where someone is, led by their country's flag: "Austin, US", or "Japan" with a quieter "Remote"
 * after it, which goes to the next line whole when both don't fit. `PersonPlace` draws it over their time; on its own it's a fact's value.
 */
export function PersonPlaceLine({ location }: { location: string }) {
  const parsed = parseLocation(location);
  return (
    <PageFact
      icon={parsed.countryCode ? undefined : MapPinIcon}
      mark={<CountryFlag code={parsed.countryCode} />}
      title={parsed.raw}
    >
      <span className={classes.placeLine}>
        <span className={classes.placeName}>{placeLabel(parsed)}</span>
        {parsed.remote && parsed.country && (
          <FactDetail>
            <fbt desc="After the place someone works from remotely, on their profile and card">
              Remote
            </fbt>
          </FactDetail>
        )}
      </span>
    </PageFact>
  );
}
