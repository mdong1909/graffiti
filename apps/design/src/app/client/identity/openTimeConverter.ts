import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { useSyncExternalStore } from "react";

/**
 * What the app's one time converter (`TimeConverter`) shows. It keeps its zone once closed, so the
 * dialog fades out with its words still in it.
 */
type ConverterState = { timeZone: TimeZone; opened: boolean };

let state: ConverterState | null = null;
const listeners = new Set<() => void>();

function show(next: ConverterState) {
  state = next;
  for (const listener of listeners) {
    listener();
  }
}

/** Compares `timeZone` with the viewer's own time, in a dialog over the page. */
export function openTimeConverter(timeZone: TimeZone): void {
  show({ timeZone, opened: true });
}

export function closeTimeConverter(): void {
  if (state) {
    show({ ...state, opened: false });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The converter's state, or null before anyone has opened it. */
export function useTimeConverter(): ConverterState | null {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
}
