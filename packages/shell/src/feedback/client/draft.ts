import {
  FEEDBACK_ID,
  FEEDBACK_KINDS,
  MAX_SCREENSHOTS,
  newFeedbackId,
} from "@graffiti/shared/feedback/feedback.ts";
import type { FeedbackKind } from "@graffiti/shared/feedback/feedback.ts";
import { useSyncExternalStore } from "react";
import { z } from "zod";

import { releaseShot } from "./capture.ts";
import type { FeedbackShot } from "./capture.ts";
import type { FeedbackFailureReport, FeedbackSection } from "./store.ts";

/** The parts of "Sent with it" a sender can take off. */
export const CONTEXT_PARTS = ["device", "page", "trail", "errors", "build"] as const;
export type FeedbackContextPart = (typeof CONTEXT_PARTS)[number];

/**
 * The feedback being written in this tab. It outlives closing the composer, and its words
 * outlive a reload (sessionStorage); screenshots and files stay in memory only.
 */
export type FeedbackDraft = {
  /** What it's sent under, once it has been, until its words change: sent again, it's the same one. */
  id: string | null;
  kind: FeedbackKind;
  message: string;
  section: FeedbackSection | null;
  report: FeedbackFailureReport | null;
  removed: ReadonlyArray<FeedbackContextPart>;
  /** Similar feedback the sender said "Same for me" to, linked to theirs when it's sent. */
  sameAs: ReadonlyArray<string>;
  /** Screenshots of the tab the sender added, newest first. */
  shots: ReadonlyArray<FeedbackShot>;
  files: ReadonlyArray<File>;
};

const KEY = "graffiti-feedback-draft";

const storedSchema = z.object({
  id: z.string().regex(FEEDBACK_ID).nullable().default(null),
  kind: z.enum(FEEDBACK_KINDS),
  message: z.string().max(20_000),
  section: z.object({ anchor: z.string(), title: z.string() }).nullable(),
  report: z.object({ reference: z.string().nullable(), where: z.string() }).nullable(),
  removed: z.array(z.enum(CONTEXT_PARTS)),
  sameAs: z.array(z.string()).max(3).default([]),
});

const EMPTY: FeedbackDraft = {
  id: null,
  kind: "bug",
  message: "",
  section: null,
  report: null,
  removed: [],
  sameAs: [],
  shots: [],
  files: [],
};

function stored(): FeedbackDraft {
  try {
    const parsed = storedSchema.safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? "null"));
    return parsed.success ? { ...EMPTY, ...parsed.data } : EMPTY;
  } catch {
    return EMPTY;
  }
}

let draft: FeedbackDraft | null = null;
const listeners = new Set<() => void>();

function current(): FeedbackDraft {
  draft ??= stored();
  return draft;
}

/** Changes the draft and keeps its words for a reload. */
export function updateDraft(change: (draft: FeedbackDraft) => Partial<FeedbackDraft>) {
  const before = current();
  const next = { ...before, ...change(before) };
  if (next.message !== before.message || next.kind !== before.kind) {
    next.id = null;
  }
  for (const shot of before.shots) {
    if (!next.shots.includes(shot)) {
      releaseShot(shot);
    }
  }
  draft = next;
  try {
    const { id, kind, message, section, report, removed, sameAs } = next;
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ id, kind, message, section, report, removed, sameAs }),
    );
  } catch {
    // Private windows may refuse storage; the draft still lasts until the tab closes.
  }
  for (const listener of listeners) {
    listener();
  }
}

/** The draft's ID, for sending it: the one it was sent under before, or a new one. */
export function draftId(): string {
  const id = current().id ?? newFeedbackId();
  updateDraft(() => ({ id }));
  return id;
}

/** Links the draft to feedback the sender said "Same for me" to, up to three, or unlinks it. */
export function markSameAs(id: string, on: boolean) {
  updateDraft((current) => ({
    sameAs: on
      ? [...current.sameAs.filter((each) => each !== id), id].slice(-3)
      : current.sameAs.filter((each) => each !== id),
  }));
}

/** Whether a screenshot is in the draft, so it goes with the feedback. */
export function isAttached(shot: FeedbackShot): boolean {
  return current().shots.includes(shot);
}

/**
 * Attaches `finished`, what the sender made of `shot` in the editor: in its place when it was
 * attached already, or else first, keeping no more than a feedback holds. This is the only way in,
 * so a screenshot nobody pressed Done on is never sent.
 */
export function attachShot(shot: FeedbackShot, finished: FeedbackShot) {
  if (isAttached(shot)) {
    updateDraft((current) => ({
      shots: current.shots.map((each) => (each === shot ? finished : each)),
    }));
    return;
  }
  updateDraft((current) => ({ shots: [finished, ...current.shots].slice(0, MAX_SCREENSHOTS) }));
  if (finished !== shot) {
    releaseShot(shot);
  }
}

/** Leaves the editor without its marks: a screenshot that wasn't attached yet is gone. */
export function leaveShot(shot: FeedbackShot) {
  if (!isAttached(shot)) {
    releaseShot(shot);
  }
}

/** Starts over once a feedback is sent. */
export function clearDraft() {
  updateDraft(() => EMPTY);
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The draft as it is now, outside React. */
export function readDraft(): FeedbackDraft {
  return current();
}

/** The draft, read in the browser; the server renders the composer closed. */
export function useFeedbackDraft(): FeedbackDraft {
  return useSyncExternalStore(subscribe, current, () => EMPTY);
}
