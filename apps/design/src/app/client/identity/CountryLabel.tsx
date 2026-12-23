import { parseLocation, shortCountryName } from "@graffiti/shared/people/location.ts";
import { CountryFlag } from "@graffiti/ui/people/CountryFlag";

import classes from "./CountryLabel.module.css";

/**
 * Just the country, compactly, for lists: its flag, then "Japan" or "US". Inline text, so a
 * truncated line ends in an ellipsis. Falls back to the office or place when there's no
 * country, and hovering shows Workday's original string.
 */
export function CountryLabel({ location }: { location: string }) {
  const { country, countryCode, detail, raw } = parseLocation(location);
  const label = countryCode ? shortCountryName(countryCode) : (country ?? detail ?? raw);
  return (
    <span title={raw} className={classes.label}>
      {countryCode && <CountryFlag code={countryCode} size={15} />}
      {label}
    </span>
  );
}
