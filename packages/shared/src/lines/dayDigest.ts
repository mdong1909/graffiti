import { splitByDay } from "../time/time.ts";

/** How several events of a kind that rarely matters by itself read together: "1 file uploaded", "3 files uploaded". */
export type RoutineWords = { one: string; many: string };

export type DigestedEvent = {
  at: number;
  /** Set when the event folds into its day's last line, null when it gets a row of its own. */
  routine: RoutineWords | null;
};

export type DigestRow<Event> =
  | { kind: "event"; event: Event }
  | {
      kind: "routine";
      day: string;
      /** What was folded, counted by its words: "3 files uploaded, 1 file restored". */
      summary: string;
      events: ReadonlyArray<Event>;
    };

export type DigestDay<Event> = {
  id: string;
  /** Its latest event's time, for its heading. */
  at: number;
  rows: ReadonlyArray<DigestRow<Event>>;
};

type DigestOptions = {
  /** The reader's, which decides where a day starts. */
  timeZone: string;
  /** Whether there are earlier events that haven't loaded. */
  hasEarlier: boolean;
};

/**
 * Events, the latest first, as a day each: a row for what matters, then one that counts the routine ones.
 * The earliest day's count waits until the whole day has loaded, since it would be too low before.
 */
export const digestByDay = <Event extends DigestedEvent>(
  events: ReadonlyArray<Event>,
  { timeZone, hasEarlier }: DigestOptions,
): ReadonlyArray<DigestDay<Event>> => {
  const days = splitByDay(events, ({ at }) => at, timeZone);

  return days.flatMap(({ day, at, items }, index) => {
    if (day === null || at === null) {
      return [];
    }

    const isWhole = !hasEarlier || index < days.length - 1;
    const routine = items.filter((event) => event.routine !== null);
    const rows: Array<DigestRow<Event>> = items
      .filter((event) => event.routine === null)
      .map((event) => ({ kind: "event", event }));

    if (routine.length > 0 && isWhole) {
      rows.push({ kind: "routine", day, summary: countRoutine(routine), events: routine });
    }

    return rows.length > 0 ? [{ id: day, at, rows }] : [];
  });
};

const countRoutine = (events: ReadonlyArray<DigestedEvent>) => {
  const counts = new Map<string, { words: RoutineWords; count: number }>();

  for (const { routine: words } of events) {
    if (words) {
      counts.set(words.many, { words, count: (counts.get(words.many)?.count ?? 0) + 1 });
    }
  }

  return [...counts.values()]
    .map(({ words, count }) => `${count} ${count === 1 ? words.one : words.many}`)
    .join(", ");
};
