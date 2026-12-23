import { parseLocation, placeLabel } from "./location.ts";

/** One country a team's members are in, and how many of them are there. */
export interface TeamCountry {
  /** ISO 3166 code, for the flag. */
  code: string;
  name: string;
  people: number;
}

/**
 * Where a team is, from its members' places: one place when they share a country (their shared
 * place, "Lisbon, Portugal", else the country), or several countries, most people first.
 */
export type TeamPlace =
  | { kind: "one"; code: string; label: string }
  | { kind: "many"; countries: ReadonlyArray<TeamCountry> };

/**
 * Where a team is, from its members' locations as Workday writes them; null when none can be
 * placed. `TeamPlaceLine` (`@graffiti/ui/people`) draws it.
 */
export function teamPlace(locations: ReadonlyArray<string>): TeamPlace | null {
  const places = locations.map(parseLocation);
  const counts = new Map<string, TeamCountry>();
  for (const place of places) {
    if (place.countryCode && place.country) {
      const known = counts.get(place.countryCode);
      counts.set(place.countryCode, {
        code: place.countryCode,
        name: place.country,
        people: (known?.people ?? 0) + 1,
      });
    }
  }
  const countries = [...counts.values()].sort((a, b) => b.people - a.people);
  const [only] = countries;
  if (!only) {
    return null;
  }
  if (countries.length === 1) {
    const labels = new Set(places.flatMap((place) => (place.country ? [placeLabel(place)] : [])));
    const [shared] = labels;
    return {
      kind: "one",
      code: only.code,
      label: labels.size === 1 && shared ? shared : only.name,
    };
  }
  return { kind: "many", countries };
}
