import { countryCode, countryName } from "../format/format.js";

/**
 * Turns Workday's location strings into a country and a short detail. Workday writes them
 * three ways, none with a separate country field:
 *
 * - "Remote - Japan": remote, in a country.
 * - "Remote - Washington": remote, in a US state (or a Canadian province, Australian state).
 * - "Austin - 405 Comal": an office, as city and building; the country comes from the city.
 */

export interface ParsedLocation {
  /** "Japan", "United States"; `null` when it couldn't be worked out. */
  country: string | null;
  /** ISO 3166 code for the flag, e.g. "JP". */
  countryCode: string | null;
  /** "Remote", "Remote, Washington", "Austin office"; `null` when there's nothing to add. */
  detail: string | null;
  /** The string as Workday has it. */
  raw: string;
  /** "Austin" for an office; left out for remote work and a bare country. */
  city?: string | undefined;
  /** "Washington" for remote work in a US state, Canadian province, or Australian state. */
  region?: string | undefined;
  /** Whether Workday lists them as remote. */
  remote?: boolean | undefined;
}

const US_STATES = new Set([
  "Alabama",
  "Alaska",
  "Arizona",
  "Arkansas",
  "California",
  "Colorado",
  "Connecticut",
  "Delaware",
  "District of Columbia",
  "Florida",
  "Georgia",
  "Hawaii",
  "Idaho",
  "Illinois",
  "Indiana",
  "Iowa",
  "Kansas",
  "Kentucky",
  "Louisiana",
  "Maine",
  "Maryland",
  "Massachusetts",
  "Michigan",
  "Minnesota",
  "Mississippi",
  "Missouri",
  "Montana",
  "Nebraska",
  "Nevada",
  "New Hampshire",
  "New Jersey",
  "New Mexico",
  "New York",
  "North Carolina",
  "North Dakota",
  "Ohio",
  "Oklahoma",
  "Oregon",
  "Pennsylvania",
  "Rhode Island",
  "South Carolina",
  "South Dakota",
  "Tennessee",
  "Texas",
  "Utah",
  "Vermont",
  "Virginia",
  "Washington",
  "Washington DC",
  "West Virginia",
  "Wisconsin",
  "Wyoming",
]);

const CA_PROVINCES = new Set([
  "Alberta",
  "British Columbia",
  "Manitoba",
  "New Brunswick",
  "Newfoundland and Labrador",
  "Nova Scotia",
  "Ontario",
  "Prince Edward Island",
  "Quebec",
  "Saskatchewan",
]);

const AU_STATES = new Set([
  "New South Wales",
  "Queensland",
  "South Australia",
  "Tasmania",
  "Victoria",
  "Western Australia",
  "Australian Capital Territory",
  "Northern Territory",
]);

/** Names Workday uses that aren't the standard English country name. */
const COUNTRY_ALIASES = new Map([
  ["uk", "GB"],
  ["england", "GB"],
  ["scotland", "GB"],
  ["wales", "GB"],
  ["usa", "US"],
  ["us", "US"],
  ["korea", "KR"],
  ["south korea", "KR"],
  ["uae", "AE"],
  ["czech republic", "CZ"],
  ["turkey", "TR"],
]);

/** Cities with Cloudflare offices that aren't themselves country names. */
const OFFICE_COUNTRIES = new Map([
  ["Austin", "US"],
  ["San Francisco", "US"],
  ["New York City", "US"],
  ["New York", "US"],
  ["Seattle", "US"],
  ["Washington DC", "US"],
  ["Chicago", "US"],
  ["Denver", "US"],
  ["Miami", "US"],
  ["Atlanta", "US"],
  ["Champaign", "US"],
  ["Boston", "US"],
  ["London", "GB"],
  ["Lisbon", "PT"],
  ["Munich", "DE"],
  ["Berlin", "DE"],
  ["Paris", "FR"],
  ["Amsterdam", "NL"],
  ["Dublin", "IE"],
  ["Zurich", "CH"],
  ["Warsaw", "PL"],
  ["Sydney", "AU"],
  ["Melbourne", "AU"],
  ["Tokyo", "JP"],
  ["Beijing", "CN"],
  ["Shanghai", "CN"],
  ["Bengaluru", "IN"],
  ["Bangalore", "IN"],
  ["Toronto", "CA"],
  ["Mexico City", "MX"],
  ["Dubai", "AE"],
  ["Seoul", "KR"],
  ["Taipei", "TW"],
]);

/** The ISO 3166 code for a country's English name or common alias: "Portugal" → "PT", "UK" → "GB". */
export function codeForCountry(name: string): string | null {
  const key = name.trim().toLowerCase();
  return COUNTRY_ALIASES.get(key) ?? countryCode(key);
}

function located(
  code: string,
  detail: string | null,
  raw: string,
  parts: Pick<ParsedLocation, "city" | "region" | "remote"> = {},
): ParsedLocation {
  return { country: countryName(code), countryCode: code, detail, raw, ...parts };
}

export function parseLocation(raw: string): ParsedLocation {
  const [head = "", ...rest] = raw.split(" - ").map((part) => part.trim());
  const tail = rest.join(" - ");

  if (head.toLowerCase() === "remote" && tail) {
    // States first: Georgia is also a country, and far more people here work from the state.
    if (US_STATES.has(tail)) {
      return located("US", `Remote, ${tail}`, raw, { remote: true, region: tail });
    }
    if (CA_PROVINCES.has(tail)) {
      return located("CA", `Remote, ${tail}`, raw, { remote: true, region: tail });
    }
    if (AU_STATES.has(tail)) {
      return located("AU", `Remote, ${tail}`, raw, { remote: true, region: tail });
    }
    const code = codeForCountry(tail);
    if (code) {
      return located(code, "Remote", raw, { remote: true });
    }
    return { country: tail, countryCode: null, detail: "Remote", raw, remote: true };
  }

  if (head && tail) {
    const code = OFFICE_COUNTRIES.get(head) ?? codeForCountry(head);
    if (code) {
      const country = countryName(code);
      return located(code, country === head ? "Office" : `${head} office`, raw, { city: head });
    }
    return { country: null, countryCode: null, detail: `${head} office`, raw };
  }

  const trimmed = raw.trim();
  const office = OFFICE_COUNTRIES.get(trimmed);
  if (office) {
    return { country: countryName(office), countryCode: office, detail: null, city: trimmed, raw };
  }
  const code = codeForCountry(raw);
  return code ? located(code, null, raw) : { country: null, countryCode: null, detail: raw, raw };
}

/**
 * Where someone works: "Japan", "Washington, United States", "Austin, United States". Remote is how
 * someone works, not where, so it's left to `remote`, for a line to say after the place. Falls back
 * to Workday's own words when the country isn't known.
 */
export function placeLabel(location: ParsedLocation): string {
  const { country, city, region, raw } = location;
  if (!country) {
    return location.detail ?? raw;
  }
  if (region) {
    return `${region}, ${country}`;
  }
  return city && city !== country ? `${city}, ${country}` : country;
}

/** The country's short English name for tight spaces: "US", "UK", "UAE", "Japan". */
export function shortCountryName(code: string): string {
  // The one long name the runtime's short style leaves long.
  return code === "AE" ? "UAE" : countryName(code, "short");
}
