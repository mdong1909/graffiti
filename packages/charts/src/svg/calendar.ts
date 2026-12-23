const DAY_MS = 86_400_000;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The days from `start` to `end` (`YYYY-MM-DD`, read in UTC so a day stays on its own date) as
 * week columns of seven, each starting on `firstDayOfWeek` (0 for Sunday). Days before `start`
 * or after `end` in the first and last weeks are null, so they're left blank.
 */
export function calendarWeeks(
  start: string,
  end: string,
  firstDayOfWeek: number,
): Array<Array<string | null>> {
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  const lead = (new Date(startMs).getUTCDay() - firstDayOfWeek + 7) % 7;
  const weeks: Array<Array<string | null>> = [];
  for (let weekMs = startMs - lead * DAY_MS; weekMs <= endMs; weekMs += 7 * DAY_MS) {
    weeks.push(
      Array.from({ length: 7 }, (_, day) => {
        const ms = weekMs + day * DAY_MS;
        return ms >= startMs && ms <= endMs ? isoDay(ms) : null;
      }),
    );
  }
  return weeks;
}

/** A run of week columns in one month: which month (0 for January), its first column, how many. */
export type CalendarMonth = { month: number; column: number; weeks: number };

/** The months across `weeks`, each column counted in the month its first day falls in. */
export function calendarMonths(
  weeks: ReadonlyArray<ReadonlyArray<string | null>>,
): Array<CalendarMonth> {
  const months: Array<CalendarMonth> = [];
  weeks.forEach((week, column) => {
    const day = week[0] ?? week.findLast((each) => each !== null) ?? null;
    const month = day === null ? -1 : Number(day.slice(5, 7)) - 1;
    const current = months.at(-1);
    if (current && current.month === month) {
      current.weeks += 1;
    } else {
      months.push({ month, column, weeks: 1 });
    }
  });
  return months;
}

const DAY_STEPS = new Map([
  ["ArrowUp", -1],
  ["ArrowDown", 1],
  ["ArrowLeft", -7],
  ["ArrowRight", 7],
]);

/**
 * The day an arrow key moves to from `date`: up and down a day, left and right a week. A move off
 * the drawn days stays put; a key that isn't an arrow gives null.
 */
export function stepCalendarDay(
  weeks: ReadonlyArray<ReadonlyArray<string | null>>,
  date: string,
  key: string,
): string | null {
  const step = DAY_STEPS.get(key);
  if (step === undefined) {
    return null;
  }
  const days = weeks.flat();
  return days[days.indexOf(date) + step] ?? date;
}
