/// <reference types="fbtee/ReactTypes.d.ts" />

import { shortCountryName } from "@graffiti/shared/people/location.ts";
import type { TeamCountry, TeamPlace } from "@graffiti/shared/people/teamPlace.ts";
import { Box, Tooltip } from "@mantine/core";
import { MapPinIcon } from "@phosphor-icons/react";
import { Fragment } from "react";

import { PlaceholderText } from "../loading/Placeholder.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import { PageFact } from "../PageFact.tsx";
import { CountryFlag, flagStackItem } from "./CountryFlag.tsx";

import classes from "./PersonPlace.module.css";

/** How many flags show before the "+N" takes the rest. */
const FLAGS_SHOWN = 3;

/**
 * Where a team is, from its members' places (`teamPlace`), as a person's place line reads: the
 * place they share ("Lisbon, Portugal"), two countries by name ("Japan & Germany"), or how many
 * there are, led by their flags. Hovering several lists each with how many people are there.
 * Inside a `Placeholder`, a `place` of `undefined` (not known yet) is the line with a bar.
 *
 * ```tsx
 * <TeamPlaceLine place={team.place} />
 * ```
 */
export function TeamPlaceLine({ place }: { place: TeamPlace | undefined }) {
  if (!place) {
    return (
      <PageFact icon={MapPinIcon}>
        <PlaceholderText width={120} />
      </PageFact>
    );
  }
  if (place.kind === "one") {
    return (
      <PageFact mark={<CountryFlag code={place.code} />}>
        <span className={classes.placeName}>{place.label}</span>
      </PageFact>
    );
  }
  const { countries } = place;
  return (
    <Tooltip
      label={<CountryList countries={countries} />}
      position="bottom-start"
      events={{ hover: true, focus: false, touch: true }}
    >
      <Box w="fit-content" maw="100%">
        <PageFact
          mark={
            // The line's own tip lists every country.
            <OverlapStack
              of="flags"
              size={16}
              max={FLAGS_SHOWN}
              items={countries.map(({ code }) => flagStackItem(code))}
              aria-hidden
            />
          }
        >
          <span className={classes.placeName}>
            {countries.length === 2 ? (
              countries.map((country) => shortCountryName(country.code)).join(" & ")
            ) : (
              <fbt desc="How many countries a team's members are in, after their flags">
                <fbt:plural count={countries.length} many="countries" showCount="yes">
                  country
                </fbt:plural>
              </fbt>
            )}
          </span>
        </PageFact>
      </Box>
    </Tooltip>
  );
}

/** Each country and how many people are there, the counts in a column of their own. */
function CountryList({ countries }: { countries: ReadonlyArray<TeamCountry> }) {
  return (
    <div className={classes.countries}>
      {countries.map((country) => (
        <Fragment key={country.code}>
          <CountryFlag code={country.code} />
          <span>{country.name}</span>
          <span className={classes.people}>{country.people}</span>
        </Fragment>
      ))}
    </div>
  );
}
