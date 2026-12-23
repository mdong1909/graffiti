import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { clockCookie, deviceTimeZone } from "@graffiti/shared/time/time.ts";
import type { Clock, ServerClock } from "@graffiti/shared/time/time.ts";
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { useAppearance } from "./theme/useAppearance.tsx";

interface TimeContext {
  /** The zone the server rendered dates in. */
  timeZone: string;
  /** When the server rendered the page. */
  renderedAt: number | null;
}

const Context = createContext<TimeContext>({ timeZone: "UTC", renderedAt: null });

/**
 * The server's side of the reader's clock, for `RelativeTime`, `LiveFor`, `useNow` and
 * `useTimeClock`: the zone it renders dates in, and the request's time. Times then render in the
 * HTML and hydrate unchanged, then switch to the browser's own zone. How they're written (12 or 24
 * hours, the order of a date, numbers) comes from the reader's appearance, the same on both. Context
 * carries only these, which stay the same while the page hydrates (the request's, not the
 * browser's); the minute ticks in `useNow`'s store, so only the times themselves re-render,
 * never what's above a hydrating boundary. Without `renderedAt`, times appear once the page
 * hydrates.
 *
 * With `cookie`, the browser saves its zone there once the page mounts, and the server reads it for
 * the next page with `readClockCookie(cookieHeader, cookie)` from `@graffiti/shared/time/time.ts`.
 */
export function TimeProvider({
  clock,
  renderedAt = null,
  cookie,
  children,
}: {
  /** The reader's zone as the server knows it. */
  clock: ServerClock;
  renderedAt?: number | null | undefined;
  /** The cookie to save the browser's zone in, for the server's next render. */
  cookie?: string | undefined;
  children: ReactNode;
}) {
  const { timeZone } = clock;
  useEffect(() => {
    if (cookie !== undefined) {
      document.cookie = clockCookie(cookie, { timeZone: deviceTimeZone() });
    }
  }, [cookie]);
  // The same object while the inputs are, so a re-render above never re-renders every time.
  const value = useMemo(() => ({ timeZone, renderedAt }), [timeZone, renderedAt]);
  return <Context value={value}>{children}</Context>;
}

let browserZone: string | null = null;

/** The browser's zone, read once. */
function browserTimeZone(): string {
  browserZone ??= deviceTimeZone();
  return browserZone;
}

/**
 * The reader's clock: the server's zone while the page hydrates, so labels match the HTML, then
 * the browser's, and always the region from their appearance (`RegionFormats`), which the server
 * rendered with too. Pass it to `@graffiti/shared/time/time.ts`'s functions, and its `region` to
 * `numberFormats` from `@graffiti/shared/format/format.js`.
 */
export function useTimeClock(): Clock {
  const { timeZone: serverZone } = useContext(Context);
  const { region } = useAppearance().appearance;
  const timeZone = useHydrated() ? browserTimeZone() : serverZone;
  return useMemo(() => ({ timeZone, region }), [timeZone, region]);
}

function subscribeToMinutes(onTick: () => void) {
  const timer = setInterval(onTick, 15_000);
  return () => clearInterval(timer);
}

const currentMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

/**
 * The current minute in ms, ticking while mounted: the minute the server rendered in while the
 * page hydrates, then the browser's. `null` until hydration where no `renderedAt` was given.
 */
export function useNow(): number | null {
  const { renderedAt } = useContext(Context);
  return useSyncExternalStore(subscribeToMinutes, currentMinute, () =>
    renderedAt === null ? null : Math.floor(renderedAt / 60_000) * 60_000,
  );
}

function subscribeToSeconds(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

const currentSecond = () => Math.floor(Date.now() / 1000) * 1000;

/**
 * The current second in ms, ticking while mounted, for `Elapsed`. `null` until the page hydrates,
 * since the server's second is gone by then. Everything else reads `useNow`'s minute.
 */
export function useSecond(): number | null {
  return useSyncExternalStore(subscribeToSeconds, currentSecond, () => null);
}
