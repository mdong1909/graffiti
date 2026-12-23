import type { FeedbackKind } from "@graffiti/shared/feedback/feedback.ts";
import { useSyncExternalStore } from "react";

/** A section a feedback points at, by its anchor. */
export type FeedbackSection = { anchor: string; title: string };

/** A failure an error screen offers to report, its reference attached. */
export type FeedbackFailureReport = { reference: string | null; where: string };

/** How the composer was opened: from the header, about a section, or to report a failure. */
export type FeedbackOpening = {
  kind?: FeedbackKind | undefined;
  section?: FeedbackSection | undefined;
  report?: FeedbackFailureReport | undefined;
};

type ComposerState = {
  opened: boolean;
  /** What the latest opening asked for, applied to the draft once. */
  opening: FeedbackOpening | null;
  /** Counts openings, so each one is applied even when it asks the same as the last. */
  openings: number;
};

let state: ComposerState = { opened: false, opening: null, openings: 0 };
const listeners = new Set<() => void>();

function set(next: ComposerState) {
  state = next;
  for (const listener of listeners) {
    listener();
  }
}

/** Opens the composer, keeping the draft, and applies what this opening asks for. */
export function openFeedback(opening: FeedbackOpening = {}) {
  set({ opened: true, opening, openings: state.openings + 1 });
}

/** Closes it; the draft stays for the next opening in this tab. */
export function closeFeedback() {
  set({ ...state, opened: false });
}

/** Opens it from the header button, or closes it when it's open. */
export function toggleFeedback() {
  if (state.opened) {
    closeFeedback();
  } else {
    openFeedback();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const SERVER: ComposerState = { opened: false, opening: null, openings: 0 };

/** Whether the composer is open, and how it was last opened. */
export function useFeedbackComposer(): ComposerState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER,
  );
}
