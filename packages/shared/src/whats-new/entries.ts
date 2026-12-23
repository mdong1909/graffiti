/**
 * What's new entries: one Markdown file per entry, `<YYYY-MM-DD>-<slug>.md`, with YAML front
 * matter (`title`, and optionally `tool` and `link`) over a sentence or two of Markdown. The file's
 * date is the day the feature shipped. An app reads its folder with `import.meta.glob` and passes
 * the files to `readWhatsNewEntries`; anything else it shows (Bastion's host releases) joins
 * through `mergeWhatsNewEntries`.
 */

import { parse } from "yaml";
import { z } from "zod";

/** One thing that changed in the app, newest first in every list. */
export interface WhatsNewEntry {
  /** Unique in the app: the file's name without `.md`, or `host-<version>` for a host release. */
  readonly id: string;
  /** The day it shipped, `YYYY-MM-DD`. */
  readonly date: string;
  /** The start of that day in UTC, in ms: what seen marks compare. */
  readonly at: number;
  readonly title: string;
  /** Markdown. */
  readonly body: string;
  /** The tool it's about, whose look the row takes. */
  readonly tool?: string | undefined;
  /** Where Try it goes: a path in the app. */
  readonly link?: string | undefined;
  /** A host release's version. */
  readonly version?: string | undefined;
}

const WhatsNewFrontMatter = z
  .object({
    title: z.string().min(1),
    tool: z.string().min(1).optional(),
    link: z.string().startsWith("/").optional(),
  })
  .strict();

const FRONT_MATTER_FENCE = "---";

/** The day's start in UTC, in ms, for a `YYYY-MM-DD` date. */
export function whatsNewDayStart(date: string): number {
  return Date.parse(`${z.iso.date().parse(date)}T00:00:00Z`);
}

/** The entry in one file, given its path (only the file's name counts) and its text. */
export function readWhatsNewEntry(path: string, text: string): WhatsNewEntry {
  const name = path.slice(path.lastIndexOf("/") + 1);
  if (!name.endsWith(".md")) {
    throw new Error(`${path}: a What's new entry is a .md file.`);
  }
  const id = name.slice(0, -".md".length);
  const date = id.slice(0, 10);
  if (!z.iso.date().safeParse(date).success || id[10] !== "-" || id.length === 11) {
    throw new Error(`${path}: name it <YYYY-MM-DD>-<slug>.md, with the day it shipped.`);
  }
  const lines = text.split("\n");
  const close = lines.indexOf(FRONT_MATTER_FENCE, 1);
  if (lines[0] !== FRONT_MATTER_FENCE || close === -1) {
    throw new Error(`${path}: start with front matter between --- lines.`);
  }
  const front = WhatsNewFrontMatter.safeParse(parse(lines.slice(1, close).join("\n")));
  if (!front.success) {
    throw new Error(`${path}: ${z.prettifyError(front.error)}`);
  }
  const body = lines
    .slice(close + 1)
    .join("\n")
    .trim();
  if (body === "") {
    throw new Error(`${path}: say what changed under the front matter.`);
  }
  return { id, date, at: whatsNewDayStart(date), body, ...front.data };
}

/** Every entry in `files` (path to text, as `import.meta.glob` with `?raw` returns them), newest first. */
export function readWhatsNewEntries(files: Record<string, string>): Array<WhatsNewEntry> {
  return sortWhatsNewEntries(
    Object.entries(files).map(([path, text]) => readWhatsNewEntry(path, text)),
  );
}

// Newest day first, and within a day by id, so the order never depends on how files were read.
function sortWhatsNewEntries(entries: Array<WhatsNewEntry>): Array<WhatsNewEntry> {
  return entries.sort((a, b) => b.at - a.at || b.id.localeCompare(a.id));
}

/** Several lists of entries as one, newest first. */
export function mergeWhatsNewEntries(
  ...lists: ReadonlyArray<ReadonlyArray<WhatsNewEntry>>
): Array<WhatsNewEntry> {
  return sortWhatsNewEntries(lists.flat());
}

/** How far back someone's first look reaches, when they've never opened What's new. */
export const WHATS_NEW_FIRST_LOOK_DAYS = 30;

const DAY = 86_400_000;

/**
 * The time after which an entry is new to someone: their seen mark, or, before they've ever looked,
 * the later of when they first signed in and `WHATS_NEW_FIRST_LOOK_DAYS` ago. Someone new sees
 * nothing new (the tour covers them), and a long-time user's first look shows a month.
 */
export function whatsNewSince({
  seenAt,
  firstSignInAt,
  now,
}: {
  seenAt: number | null;
  firstSignInAt: number;
  now: number;
}): number {
  return seenAt ?? Math.max(firstSignInAt, now - WHATS_NEW_FIRST_LOOK_DAYS * DAY);
}

/** Whether `entry` is new to someone whose `since` (from `whatsNewSince`) is this. */
export function isNewWhatsNew(entry: WhatsNewEntry, since: number): boolean {
  return entry.at > since;
}

/** How many of `entries` are new to someone. */
export function countNewWhatsNew(entries: ReadonlyArray<WhatsNewEntry>, since: number): number {
  return entries.filter((entry) => isNewWhatsNew(entry, since)).length;
}
