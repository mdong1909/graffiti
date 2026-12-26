export const ACTIVITY_SOURCES = [
  { id: "files", label: "Files", color: "orange" },
  { id: "esignature", label: "Signing", color: "violet" },
  { id: "issues", label: "Issues", color: "indigo" },
] as const;

const DAY = 86_400_000;

const toDate = (at: number) => new Date(at).toISOString().slice(0, 10);

/** A made-up year, the same each time: most weekdays, a little in each tool. */
export const drawYear = (now: number) => ({
  start: toDate(now - 364 * DAY),
  end: toDate(now),
  days: Array.from({ length: 365 }, (_, index) => index)
    .filter((index) => (index * 7919) % 11 < 5)
    .map((index) => ({
      date: toDate(now - index * DAY),
      source: ACTIVITY_SOURCES[(index * 31) % ACTIVITY_SOURCES.length]?.id ?? "files",
      count: 1 + ((index * 104_729) % 7),
    })),
});
