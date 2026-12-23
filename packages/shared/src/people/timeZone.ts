import { timeZoneId, timeZoneIds, timeZoneName, zoneOffsetMinutes } from "../time/time.ts";

/**
 * A Workday time zone as the directory lists it (`DirectoryPerson.timeZone`), e.g.
 * "GMT-06:00 Central Time (Chicago)". People in Chicago and Austin share "Central Time", so `name`
 * is what groups them.
 */
export interface TimeZone {
  /** "Central Time"; Workday's "Japan Standard Time" becomes "Japan Time" to fit beside a title. */
  name: string;
  /** "GMT-06:00", Workday's standard-time offset (it ignores daylight saving). */
  offset: string;
  /** Minutes east of GMT, for sorting west to east. */
  offsetMinutes: number;
  /**
   * The IANA zone for the local time, found from Workday's city ("Chicago" → "America/Chicago")
   * so daylight saving is right; a fixed `Etc/GMT±h` zone when the city isn't one; `null` when
   * neither works (half-hour offsets in an unknown city).
   */
  iana: string | null;
}

const IANA_REGIONS = [
  "America",
  "Europe",
  "Asia",
  "Australia",
  "Africa",
  "Pacific",
  "Atlantic",
  "Indian",
];

function isKnownZone(zone: string): boolean {
  return timeZoneId(zone) !== null;
}

/** Zones Workday sometimes names without a city, so daylight saving still applies. */
const ZONES_BY_NAME = new Map([
  ["Eastern Time", "America/New_York"],
  ["Central Time", "America/Chicago"],
  ["Mountain Time", "America/Denver"],
  ["Pacific Time", "America/Los_Angeles"],
  ["United Kingdom Time", "Europe/London"],
  ["Central European Time", "Europe/Paris"],
]);

const zonesByCity = new Map<string, string | null>();

/** The IANA zone named for `city`: "Chicago" → "America/Chicago", "New York" → "America/New_York". */
export function zoneForCity(city: string): string | null {
  if (!zonesByCity.has(city)) {
    zonesByCity.set(city, findZoneForCity(city));
  }
  return zonesByCity.get(city) ?? null;
}

function findZoneForCity(city: string): string | null {
  const suffix = `/${city.trim().replaceAll(" ", "_")}`;
  const listed = timeZoneIds().find((zone) => zone.endsWith(suffix));
  if (listed) {
    return listed;
  }
  // Runtimes list only canonical names ("Asia/Calcutta") but accept current ones ("Asia/Kolkata").
  return IANA_REGIONS.map((region) => region + suffix).find(isKnownZone) ?? null;
}

/** `Etc/GMT` zones count west as positive, so GMT-06:00 is "Etc/GMT+6". */
function fixedOffsetZone(offsetMinutes: number): string | null {
  if (offsetMinutes % 60 !== 0) {
    return null;
  }
  const hours = -offsetMinutes / 60;
  return hours === 0 ? "Etc/GMT" : `Etc/GMT${hours > 0 ? "+" : ""}${hours}`;
}

let genericNames: Set<string> | null = null;

/** Every zone's runtime name at `now`, worked out once: "Central Time", "Mountain Time". */
function namesInUse(now: number): Set<string> {
  if (!genericNames) {
    const names = new Set<string>();
    for (const zone of timeZoneIds()) {
      const name = timeZoneName(zone, now);
      if (name) {
        names.add(name);
      }
    }
    genericNames = names;
  }
  return genericNames;
}

/**
 * The runtime's name for a zone at `now`, as Workday writes them: "Central Time", "United
 * Kingdom Time", "Japan Time" (for "Japan Standard Time"). `null` when it has only an offset.
 * Read at `now`, not at the epoch, when some zones had other rules (Lisbon was on CET in 1970).
 * A zone that skips the daylight saving its neighbors keep stays "Standard" ("Mountain Standard
 * Time" for Phoenix), or it would be grouped with them and an hour out half the year.
 */
function genericZoneName(iana: string, now: number): string | null {
  const name = timeZoneName(iana, now);
  if (!name || name.startsWith("GMT")) {
    return null;
  }
  const short = name.replace(/ Standard Time$/, " Time");
  return short !== name && namesInUse(now).has(short) ? name : short;
}

/**
 * Parses Workday's "GMT-06:00 Central Time (Chicago)", or a bare IANA zone, which People sends
 * for some people and a demo directory sends for everyone; `null` when it's neither.
 */
export function parseWorkdayTimeZone(
  value: string | null | undefined,
  now = Date.now(),
): TimeZone | null {
  if (value && /^[A-Za-z_]+\/[A-Za-z_/+-]+$/.test(value.trim()) && isKnownZone(value.trim())) {
    const iana = value.trim();
    const offsetMinutes = zoneOffsetMinutes(iana, now);
    const city = iana.slice(iana.lastIndexOf("/") + 1).replaceAll("_", " ");
    return {
      name: genericZoneName(iana, now) ?? `${city} Time`,
      offset: formatOffset(offsetMinutes),
      offsetMinutes,
      iana,
    };
  }
  // "GMT-06:00 Central Time (Chicago)"; GMT itself has no offset: "GMT United Kingdom Time (London)".
  const match = /^GMT(?:([+-])(\d{2}):(\d{2}))?\s+(.+?)(?:\s*\(([^)]*)\))?\s*$/.exec(
    value?.trim() ?? "",
  );
  const [, sign = "+", hours = "00", minutes = "00", name, city] = match ?? [];
  if (name === undefined) {
    return null;
  }
  const offsetMinutes = (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
  return {
    name: name.replace(/ Standard Time$/, " Time"),
    offset: `GMT${sign}${hours}:${minutes}`,
    offsetMinutes,
    iana: (city && zoneForCity(city)) || ZONES_BY_NAME.get(name) || fixedOffsetZone(offsetMinutes),
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function formatOffset(offsetMinutes: number): string {
  const abs = Math.abs(offsetMinutes);
  return `GMT${offsetMinutes < 0 ? "-" : "+"}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Working hours as minutes past local midnight, 9 to 5. */
export const WORKING_HOURS = { WORK_START: 9 * 60, WORK_END: 17 * 60 } as const;

/** "14h ahead", "3h 30m behind", or `null` when `iana` is at the viewer's own offset. */
export function differenceFromViewer(
  iana: string,
  when: number,
  viewerZone: string,
): string | null {
  const minutes = zoneOffsetMinutes(iana, when) - zoneOffsetMinutes(viewerZone, when);
  if (minutes === 0) {
    return null;
  }
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const rest = abs % 60;
  const amount = [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(" ");
  return `${amount} ${minutes > 0 ? "ahead" : "behind"}`;
}
