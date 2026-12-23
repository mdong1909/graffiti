import { useFateOperations, usualDuration } from "@graffiti/client/fate/activity.ts";
import type { FateMatch } from "@graffiti/client/fate/activity.ts";
import {
  attributeOperations,
  describeWait,
  formatWait,
  isSlow,
  usualWait,
  waitStarted,
} from "@graffiti/client/loading/wait.ts";
import { Text } from "@mantine/core";
import { useMounted } from "@mantine/hooks";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import { useConnectionNote } from "../realtime/OfflineNote.tsx";
import { Placeholder, usePlaceholder } from "./Placeholder.tsx";

import classes from "./Loading.module.css";

type Match = FateMatch | ReadonlyArray<FateMatch>;

interface WaitSource {
  /** `performance.now()` when the loading state appeared. */
  since: number;
  match?: Match | undefined;
  label?: string | undefined;
}

const now = () => (typeof performance === "undefined" ? 0 : performance.now());

/**
 * A wait in progress: the fate requests it's on, how long it's been and how long it usually
 * takes. Ticks ten times a second once mounted, and reads as zero before then so the server
 * and the browser's first render agree.
 */
export function useWait({ since, match }: { since: number; match?: Match | undefined }) {
  const operations = attributeOperations(useFateOperations(), { since, match });
  const [time, setTime] = useState<number | null>(null);
  useEffect(() => {
    const interval = setInterval(() => setTime(now()), 100);
    return () => clearInterval(interval);
  }, []);
  const elapsed = time === null ? 0 : Math.max(0, time - waitStarted(operations, since));
  return {
    operations,
    elapsed,
    usual: usualWait(operations, usualDuration),
    /** False until mounted, while nothing is timed. */
    ticking: time !== null,
  };
}

/**
 * A `Suspense` boundary with the shared loading state. `fallback` draws what's coming: a
 * preview from what fate has cached, or the section itself given no data. Should the wait run
 * long, the page's one note says what it's waiting on and for how long ("Still loading Your team",
 * then "3.4s of about 2.0s"): its `label`, or else what the fate requests that started as it
 * appeared are fetching.
 * Pass `match` when those aren't the ones to report, say for a request a hover started earlier;
 * `detail="none"` keeps a boundary out of the note.
 *
 * The note is pinned to the bottom of the window, out of the page's flow, so it never moves
 * anything, and shows once: only the oldest boundary still waiting speaks, which on a page that
 * just opened is the page's own.
 *
 * `clientOnly` keeps `children` out of the server render, for slow parts of a page that load
 * once it's showing: the server draws the fallback, and the browser fetches after hydrating.
 *
 * The fallback is drawn inside a `Placeholder`, so it can be the section itself given no data:
 * its components draw their own placeholders. Inside a `Placeholder` (a page's preview), it
 * draws its fallback and fetches nothing.
 */
export function Pending({
  fallback,
  label,
  match,
  clientOnly = false,
  detail = "below",
  children,
}: {
  fallback: ReactNode;
  /**
   * What's loading, as people know it: "the profile", or a section's own title. Without one the
   * note works it out from the requests, whose fields are named for code.
   */
  label?: string | undefined;
  match?: Match | undefined;
  clientOnly?: boolean | undefined;
  /**
   * `none` keeps this boundary out of the long-wait note, for a small part of a page whose wait
   * isn't worth a word. `below` and `custom` are the same: the note has one place.
   */
  detail?: "below" | "custom" | "none" | undefined;
  children: ReactNode;
}) {
  const placeholder = usePlaceholder();
  if (placeholder) {
    return fallback;
  }
  const shown = (
    <PendingFallback label={label} match={match} noted={detail !== "none"}>
      <Placeholder>{fallback}</Placeholder>
    </PendingFallback>
  );
  return clientOnly ? (
    <ClientOnly fallback={shown}>{children}</ClientOnly>
  ) : (
    <Suspense fallback={shown}>{children}</Suspense>
  );
}

/**
 * Kept apart from `Pending` so only `clientOnly` boundaries re-render once mounted. A server-
 * rendered `Suspense` whose parent re-renders before React has hydrated it is thrown away and
 * rendered again in the browser, which blanks it for a moment and reloads its images; every
 * `Pending` flipping a mounted flag did that to the homepage's panels on each full page load.
 * Once mounted its fallback starts afresh, so the wait it reports starts with the request.
 */
function ClientOnly({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  const mounted = useMounted();
  return mounted ? <Suspense fallback={fallback}>{children}</Suspense> : fallback;
}

const NONE: ReadonlyArray<WaitSource> = [];

/**
 * The fallbacks showing that may speak in the note, oldest first. Only the browser's, kept in
 * module state because there's one window and one note; the server renders no note.
 */
let waits: ReadonlyArray<WaitSource> = NONE;
const listeners = new Set<() => void>();

function publish(next: ReadonlyArray<WaitSource>) {
  waits = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function PendingFallback({
  label,
  match,
  noted,
  children,
}: {
  label?: string | undefined;
  match?: Match | undefined;
  noted: boolean;
  children: ReactNode;
}) {
  const [source] = useState<WaitSource>(() => ({ since: now(), match, label }));
  useEffect(() => {
    if (!noted) {
      return;
    }
    publish([...waits, source]);
    return () => publish(waits.filter((other) => other !== source));
  }, [noted, source]);
  const speaking = useSyncExternalStore(
    subscribe,
    () => waits[0] === source,
    () => false,
  );
  return (
    <>
      {children}
      {speaking && <WaitNote source={source} />}
    </>
  );
}

/**
 * The line a long wait used to show inside a fallback.
 *
 * @deprecated The page's one long-wait note says it now, pinned to the bottom of the window;
 * delete this. It renders nothing.
 */
export function PendingDetail() {
  return null;
}

/**
 * The page's note on a long wait: what it's waiting on and for how long, in a small card pinned
 * to the bottom of the window. Nothing for the first second and a half, nor while the offline note
 * has its place, since being offline is the reason.
 */
function WaitNote({ source }: { source: WaitSource }) {
  const showing = useSyncExternalStore(
    subscribe,
    () => waits,
    () => NONE,
  );
  const { operations, elapsed, usual, ticking } = useWait(source);
  const connectionNote = useConnectionNote();
  if (connectionNote || !ticking || !isSlow(elapsed, usual)) {
    return null;
  }
  const what = describeWait(showing, operations);
  return createPortal(
    <Text size="xs" c="dimmed" className={classes.note} role="status">
      {what ? `Still loading ${what}` : "Still loading"}
      <span aria-hidden="true"> after {formatWait(elapsed, usual)}</span>
    </Text>,
    document.body,
  );
}
