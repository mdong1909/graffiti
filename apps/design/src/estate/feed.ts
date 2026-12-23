import { formatDate } from "@graffiti/shared/utils/format-date.ts";

import type { EventKind } from "./event-kinds";
import { getEventKind } from "./event-kinds";
import type { EstateEvent } from "./events";

// The estate's own time zone, whoever is looking and wherever the server runs.
const TIME_ZONE = "Asia/Singapore";
const DAY_MS = 24 * 60 * 60 * 1000;

export type FeedDay = {
  key: string;
  label: string;
  events: Array<EstateEvent>;
};

export type FeedThing = {
  key: string;
  title: string;
  /** Newest first, so the first says where it stands. */
  events: [EstateEvent, ...Array<EstateEvent>];
};

export const formatTime = (at: Date) =>
  formatDate(at, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TIME_ZONE,
  });

/** When something happened, short enough for a row's end: today's time, then the day. */
export const formatWhen = (at: Date, now: Date) => {
  const daysAgo = getDaysAgo(at, now);

  if (daysAgo === 0) {
    return formatTime(at);
  }

  return daysAgo === 1
    ? "Yesterday"
    : formatDate(at, {
        month: "short",
        day: "numeric",
        timeZone: TIME_ZONE,
      });
};

/** Events by the estate's calendar day, in the order given. */
export const groupByDay = (events: ReadonlyArray<EstateEvent>, now: Date): Array<FeedDay> => {
  const days = new Map<string, FeedDay>();

  for (const event of events) {
    const key = getDayKey(event.at);
    const day = days.get(key);

    if (day) {
      day.events.push(event);
    } else {
      days.set(key, {
        key,
        label: getDayLabel(event.at, now),
        events: [event],
      });
    }
  }

  return [...days.values()];
};

/** Events by what they happened to, the most recently changed first. Expects newest first. */
export const groupByThing = (events: ReadonlyArray<EstateEvent>): Array<FeedThing> => {
  const things = new Map<string, FeedThing>();

  for (const event of events) {
    const key = `${event.thing.type}:${event.thing.id}`;
    const thing = things.get(key);

    if (thing) {
      thing.events.push(event);
    } else {
      things.set(key, {
        key,
        title: event.thing.title,
        events: [event],
      });
    }
  }

  return [...things.values()];
};

/** The events worth a row of their own, and the rest counted by kind: "3 clock-ins". */
export const rollUpRoutine = (events: ReadonlyArray<EstateEvent>) => {
  const notable: Array<EstateEvent> = [];
  const counts = new Map<EventKind, number>();

  for (const event of events) {
    if (getEventKind(event.kind).routine) {
      counts.set(event.kind, (counts.get(event.kind) ?? 0) + 1);
    } else {
      notable.push(event);
    }
  }

  const routine = [...counts].map(([kind, count]) => {
    const words = getEventKind(kind).routine;

    return `${count} ${count === 1 ? words?.one : words?.many}`;
  });

  return { notable, routine };
};

// "2026-12-23" in the estate's time zone, which `Date.parse` reads as midnight UTC.
const getDayKey = (at: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  }).format(at);

const getDaysAgo = (at: Date, now: Date) =>
  Math.round((Date.parse(getDayKey(now)) - Date.parse(getDayKey(at))) / DAY_MS);

const getDayLabel = (at: Date, now: Date) => {
  const daysAgo = getDaysAgo(at, now);

  if (daysAgo === 0) {
    return "Today";
  }

  return daysAgo === 1
    ? "Yesterday"
    : formatDate(at, {
        weekday: "long",
        month: "long",
        day: "numeric",
        timeZone: TIME_ZONE,
      });
};
