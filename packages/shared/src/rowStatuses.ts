import type { BadgeTone } from "./badgeTone.ts";

/**
 * Why a row is in its list, from one short vocabulary every app shares, so "Review" or "Handed to
 * you" reads and looks the same wherever it's listed. Most are asks: something only the viewer
 * can move. A row has at most one; when none fits, it has none. Add a kind here, with its words,
 * tone, meaning, and icon (`RowStatus.tsx`), before a row needs one, never as free text.
 */
export const ROW_STATUS_KINDS = [
  "assigned",
  "review",
  "handed",
  "waiting",
  "mentioned",
  "replied",
  "limit",
  "atLimit",
  "offline",
  "stopped",
  "failed",
  "destructive",
  "added",
  "removed",
] as const;

export type RowStatusKind = (typeof ROW_STATUS_KINDS)[number];

/** A row status's words, tone, and meaning. Its icon is in `RowStatus.tsx`, which draws it. */
export interface RowStatusLook {
  label: string;
  tone: BadgeTone;
  /** When to use it and when not, in one line, for docs and Graffiti UI's demo. */
  meaning: string;
}

/**
 * Each kind's words, tone, and meaning. Yellow (`asks`) needs the viewer; blue (`info`) is an update
 * for them; orange (`warning`) is about to go wrong; red (`danger`) is broken or can't be undone; and
 * gray (`neutral`) is nothing they need to do.
 * `added` and `removed` mark a change staged in a form, like Manage access, until it's saved.
 */
export const ROW_STATUS_LOOKS: Readonly<Record<RowStatusKind, RowStatusLook>> = {
  assigned: {
    label: "Assigned to you",
    tone: "asks",
    meaning: "It’s yours to do until it’s done. Not for work someone started and passed on.",
  },
  review: {
    label: "Review",
    tone: "asks",
    meaning: "Someone asked you to review or approve their work. Not for work that’s yours to do.",
  },
  handed: {
    label: "Handed to you",
    tone: "asks",
    meaning: "Someone passed you work they started, to carry on. Not for a question or a new task.",
  },
  waiting: {
    label: "Waiting on you",
    tone: "asks",
    meaning: "It’s paused until you answer a question or decide. Not for work to carry on.",
  },
  mentioned: {
    label: "Mentioned you",
    tone: "info",
    meaning: "Someone named you in it. An update: nothing waits on your answer.",
  },
  replied: {
    label: "Replied to you",
    tone: "info",
    meaning: "Someone answered what you wrote. An update: nothing waits on you.",
  },
  limit: {
    label: "Near limit",
    tone: "warning",
    meaning: "It’s close to a usage limit or quota and stops when it reaches it.",
  },
  atLimit: {
    label: "At limit",
    tone: "danger",
    meaning: "It reached a usage limit or quota, so nothing more starts until there’s room.",
  },
  offline: {
    label: "Offline",
    tone: "neutral",
    meaning:
      "It can’t run until a machine or service it depends on is back. Not halted on purpose.",
  },
  stopped: {
    label: "Stopped",
    tone: "neutral",
    meaning: "Halted by someone or by policy, and can be resumed. Not offline or failed.",
  },
  failed: {
    label: "Failed",
    tone: "danger",
    meaning: "It ran and broke: a run, a check, a deploy. Not halted on purpose.",
  },
  destructive: {
    label: "Destructive",
    tone: "danger",
    meaning: "What a request asks can’t be taken back. Only on a request, not a row.",
  },
  added: {
    label: "New",
    tone: "positive",
    meaning: "Added in a form and waiting for Save. Not for something added recently.",
  },
  removed: {
    label: "Removed",
    tone: "danger",
    meaning: "Taken out in a form and waiting for Save. Not for something already deleted.",
  },
};
