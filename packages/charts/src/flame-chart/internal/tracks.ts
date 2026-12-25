import { indexProfile } from "../profile.ts";
import type { IndexedFrame, Profile, ProfileIndex, ProfileThread } from "../profile.ts";

/** One thread's part of a profile, drawn as a track of its own in the flame chart. */
export interface ProfileTrack {
  readonly thread: ProfileThread;
  readonly profile: Profile;
  /** Each of its frames' index in the whole profile's frames; null when they're the same. */
  readonly origin: ReadonlyArray<number> | null;
}

/** The track a profile without threads draws as: its own main thread. */
const ONLY_THREAD: ProfileThread = { id: "main", label: "Main thread", main: true };

const tracksOf = new WeakMap<Profile, ReadonlyArray<ProfileTrack>>();

/**
 * A profile split by thread, in the order `threads` lists them, each with its frames renumbered so
 * callers point inside it. A frame runs on its root's thread; frames on a thread the list doesn't
 * name are left out. A profile without threads is one track, its main thread.
 */
export function profileTracks(profile: Profile): ReadonlyArray<ProfileTrack> {
  const known = tracksOf.get(profile);
  if (known) {
    return known;
  }
  const threads = profile.threads ?? [];
  if (threads.length === 0) {
    const only = [{ thread: ONLY_THREAD, profile, origin: null }];
    tracksOf.set(profile, only);
    return only;
  }
  const { frames } = profile;
  const threadOf: Array<string | undefined> = [];
  const rootThread = (at: number): string | undefined => {
    if (at in threadOf) {
      return threadOf[at];
    }
    const frame = frames[at];
    const thread =
      frame === undefined
        ? undefined
        : frame.parent === null
          ? frame.thread
          : rootThread(frame.parent);
    threadOf[at] = thread;
    return thread;
  };
  const tracks = threads.map((thread) => {
    const renumbered = new Map<number, number>();
    const origin: Array<number> = [];
    const own = frames.flatMap((frame, at) => {
      if (rootThread(at) !== thread.id) {
        return [];
      }
      renumbered.set(at, renumbered.size);
      origin.push(at);
      return [frame];
    });
    return {
      thread,
      origin,
      profile: {
        ...profile,
        threads: [thread],
        frames: own.map((frame) => ({
          ...frame,
          parent: frame.parent === null ? null : (renumbered.get(frame.parent) ?? null),
        })),
      },
    };
  });
  tracksOf.set(profile, tracks);
  return tracks;
}

/** A browser's budget for one task on the main thread, in milliseconds, before input waits on it. */
export const LONG_TASK = 50;

/** A thread's tasks (its root calls) that ran longer than `threshold` milliseconds, idle left out. */
export function longTasks(index: ProfileIndex, threshold: number): Array<IndexedFrame> {
  const functions = index.profile.functions;
  return (index.rows[0] ?? []).filter(
    ({ frame }) => frame.end - frame.start > threshold && !functions?.[frame.fn]?.idle,
  );
}

/** How busy a profile's threads were over time, by package, in even buckets. */
export interface ProfileActivity {
  readonly from: number;
  /** Each bucket's width in milliseconds. */
  readonly step: number;
  /**
   * Per package id (`"other"` for functions without one), how many threads were busy in each
   * bucket on average: 1 is one thread working the whole bucket.
   */
  readonly byPackage: ReadonlyMap<string, Float64Array>;
}

/**
 * Every working frame's own time, by its function's package, spread over `buckets` even buckets
 * from `from` to `to` and summed across `profiles`: what the flame chart's overview stacks.
 */
export function profileActivity(
  profiles: ReadonlyArray<Profile>,
  from: number,
  to: number,
  buckets: number,
): ProfileActivity {
  const step = Math.max(Number.EPSILON, (to - from) / buckets);
  const byPackage = new Map<string, Float64Array>();
  const add = (pack: string, a: number, b: number) => {
    if (b <= a) {
      return;
    }
    let values = byPackage.get(pack);
    if (!values) {
      values = new Float64Array(buckets);
      byPackage.set(pack, values);
    }
    const first = Math.max(0, Math.floor((a - from) / step));
    const last = Math.min(buckets - 1, Math.floor((b - from) / step));
    for (let at = first; at <= last; at += 1) {
      const start = from + at * step;
      const overlap = Math.min(b, start + step) - Math.max(a, start);
      if (overlap > 0) {
        values[at] = (values[at] ?? 0) + overlap / step;
      }
    }
  };
  for (const profile of profiles) {
    const index = indexProfile(profile);
    const functions = profile.functions;
    for (const { frame, children } of index.frames) {
      const about = functions?.[frame.fn];
      if (about?.idle) {
        continue;
      }
      const pack = about?.package ?? "other";
      // Its own time is what its children leave of its span.
      let cursor = frame.start;
      const kids = children
        .map((child) => profile.frames[child])
        .filter((kid) => kid !== undefined)
        .sort((a, b) => a.start - b.start);
      for (const kid of kids) {
        add(pack, cursor, kid.start);
        cursor = Math.max(cursor, kid.end);
      }
      add(pack, cursor, frame.end);
    }
  }
  return { from, step, byPackage };
}
