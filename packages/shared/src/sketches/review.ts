import type { SketchCollectionEntry, SketchCommit, SketchEntry } from "./sketch.ts";

/**
 * Where someone stands with a sketch page, from their seen mark and its file's commits: never
 * opened (`new`), committed to since they last opened it (`changed`), or `seen`.
 */
export type SketchReview = "new" | "changed" | "seen";

/**
 * Someone's seen marks on the sketch pages, by page name (`devtools`, `devtools/fate`): the time
 * of the newest commit they'd seen there. Read from the app's seen marks under
 * `SKETCH_SUBJECT_PREFIX` and turned into this with `sketchMarks`.
 */
export type SketchMarks = Readonly<Record<string, number>>;

/** A page with commits: a sketch, or a collection's overview. */
type SketchPageEntry = SketchEntry | SketchCollectionEntry;

/** Every sketch page's seen-mark subject starts with this: `sketch:devtools/fate`. */
export const SKETCH_SUBJECT_PREFIX = "sketch:";

/** A sketch page's seen-mark subject: `sketch:devtools/fate`, or `sketch:devtools` for an overview. */
export function sketchSubject(name: string): string {
  return `${SKETCH_SUBJECT_PREFIX}${name}`;
}

/** Seen marks by subject, as `marksUnder(user, SKETCH_SUBJECT_PREFIX)` reads them, by page name. */
export function sketchMarks(bySubject: ReadonlyMap<string, number>): SketchMarks {
  return Object.fromEntries(
    [...bySubject].map(([subject, seenAt]) => [
      subject.slice(SKETCH_SUBJECT_PREFIX.length),
      seenAt,
    ]),
  );
}

/** The time opening `page` marks it seen up to: its newest commit's. None before its first commit. */
export function sketchSeenAt(page: SketchPageEntry): number | undefined {
  return page.commits[0]?.at;
}

/** Where someone stands with `page`; nothing to say about a file not yet committed. */
export function sketchReview(page: SketchPageEntry, marks: SketchMarks): SketchReview | undefined {
  const newest = sketchSeenAt(page);
  const mark = marks[page.name];
  if (newest === undefined) {
    return undefined;
  }
  if (mark === undefined) {
    return "new";
  }
  return newest > mark ? "changed" : "seen";
}

/** The commits to `page` since its reader's mark, newest first: what changed since they looked. */
export function sketchChanges(
  page: SketchPageEntry,
  marks: SketchMarks,
): ReadonlyArray<SketchCommit> {
  const mark = marks[page.name];
  return mark === undefined ? [] : page.commits.filter((commit) => commit.at > mark);
}

/** A collection's pages in reading order: its overview, then its sketches. */
export function collectionPages(collection: SketchCollectionEntry): Array<SketchPageEntry> {
  return [collection, ...collection.sketches];
}

/** Whether a page still waits on its reader: new to them, or changed since they looked. */
export function isLeftToReview(review: SketchReview | undefined): boolean {
  return review === "new" || review === "changed";
}

/** Where someone stands with a collection, and the newest commit in it they haven't seen. */
export interface SketchCollectionReview {
  review: SketchReview | undefined;
  latest: SketchCommit | undefined;
}

/**
 * Where someone stands with a collection as a whole: `new` until they've opened any of it,
 * `changed` while any page is new or changed to them, then `seen`. `latest` is the newest commit
 * they haven't seen, for its row's tip.
 */
export function collectionReview(
  collection: SketchCollectionEntry,
  marks: SketchMarks,
): SketchCollectionReview {
  const pages = collectionPages(collection);
  const reviews = pages.map((page) => sketchReview(page, marks));
  if (reviews.every((review) => review === undefined)) {
    return { review: undefined, latest: undefined };
  }
  if (pages.every((page) => marks[page.name] === undefined)) {
    return { review: "new", latest: undefined };
  }
  const unseen = pages
    .filter((_, at) => isLeftToReview(reviews[at]))
    .flatMap((page) => {
      const mark = marks[page.name];
      return mark === undefined ? page.commits.slice(0, 1) : sketchChanges(page, marks);
    })
    .toSorted((a, b) => b.at - a.at);
  return unseen.length > 0
    ? { review: "changed", latest: unseen[0] }
    : { review: "seen", latest: undefined };
}

/**
 * The next page in `collection` after `current` that's new or changed to its reader, wrapping
 * past the end; none when nothing else is left.
 */
export function nextToReview(
  collection: SketchCollectionEntry,
  current: string,
  marks: SketchMarks,
): SketchPageEntry | undefined {
  const pages = collectionPages(collection);
  const at = pages.findIndex((page) => page.name === current);
  return [...pages.slice(at + 1), ...pages.slice(0, Math.max(at, 0))].find((page) =>
    isLeftToReview(sketchReview(page, marks)),
  );
}
