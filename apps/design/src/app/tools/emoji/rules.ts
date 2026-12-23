import { TTL } from "@graffiti/shared/cache/index.ts";

import { checkEmojiImage } from "../../shared/emoji-image.ts";
import { MAX_ALIASES } from "../../shared/emoji-name.ts";

/**
 * The emoji tool's rules, as plain functions the storage code and the image route follow, so
 * each can be tested without a database.
 */

/** Only an animation has a still of its first frame. */
export function hasStill(frames: number): boolean {
  return frames > 1;
}

/** The file names an emoji's images are served under, `/api/emoji/<file>`. */
export function emojiFiles(row: {
  id: string;
  contentType: "image/png" | "image/gif";
  frames: number;
}) {
  const gif = row.contentType === "image/gif";
  return {
    image: `${row.id}.${gif ? "gif" : "png"}`,
    still: hasStill(row.frames) ? `${row.id}.still.png` : null,
  };
}

/** `YYYY-MM-DD` in UTC, the day a use counts towards. */
export function dayOf(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/**
 * What's wrong with the still an upload came with, or `null`: an animation needs a PNG of its
 * first frame, and anything else may not bring one, since nothing would check what it is.
 */
export function stillProblem(animated: boolean, still: Uint8Array | null): string | null {
  if (!animated) {
    return still ? "Only an animated emoji has a still." : null;
  }
  return still && checkEmojiImage("image/png", still).ok
    ? null
    : "An animated emoji needs a still of its first frame.";
}

/**
 * Whether `email` is the uploader's. Compared by the whole address, case aside, since a
 * username is only an address's local part and two domains can share one.
 */
export function isUploaderEmail(entry: { uploaderEmail: string }, email: string | null): boolean {
  return email !== null && entry.uploaderEmail.trim().toLowerCase() === email.trim().toLowerCase();
}

/**
 * The aliases a rename drops. The old name stays as an alias, so text that used it
 * still works, but an emoji keeps at most `MAX_ALIASES`: past that, the oldest go. `aliases` are
 * oldest first; renaming to one of them swaps it with the name, so it isn't counted.
 */
export function aliasesToDrop(aliases: ReadonlyArray<string>, newName: string): Array<string> {
  const kept = aliases.filter((alias) => alias !== newName);
  const over = kept.length + 1 - MAX_ALIASES;
  return over > 0 ? kept.slice(0, over) : [];
}

/**
 * Whether `openReports` hide an emoji that isn't hidden already: `threshold` is the
 * `emoji.reportsToHide` setting, reports from different people.
 */
export function shouldAutoHide({
  hidden,
  openReports,
  threshold,
}: {
  hidden: boolean;
  openReports: number;
  threshold: number;
}): boolean {
  return !hidden && openReports >= threshold;
}

/**
 * How an emoji's image is served. A deleted emoji's files are gone for everyone and a hidden
 * one's for all but admins. A shown emoji is the same for everyone, so a browser keeps it for
 * `TTL.short` without asking again (Void sends `public, max-age` to a signed-in browser as
 * `private, max-age`), short enough that a hide reaches everyone within a minute, then checks it
 * by its ETag. A hidden one, seen only by admins, is never stored.
 */
export function emojiFilePolicy({
  deleted,
  hidden,
  admin,
}: {
  deleted: boolean;
  hidden: boolean;
  admin: boolean;
}): { serve: false } | { serve: true; cacheControl: string } {
  if (deleted || (hidden && !admin)) {
    return { serve: false };
  }
  return {
    serve: true,
    cacheControl: hidden ? "private, no-store" : `public, max-age=${TTL.short / 1000}`,
  };
}

/**
 * Whether an `if-none-match` header names `etag`, so the browser's copy is current: one of a
 * comma-separated list, weak or strong, or `*`.
 */
export function etagMatches(ifNoneMatch: string | null | undefined, etag: string): boolean {
  if (!ifNoneMatch) {
    return false;
  }
  return ifNoneMatch
    .split(",")
    .some((tag) => tag.trim() === "*" || strongTag(tag) === strongTag(etag));
}

function strongTag(tag: string): string {
  return tag.trim().replace(/^W\//, "");
}

/**
 * Bumped when browsers may hold a copy of an emoji's file they must not keep using. Version 2
 * leaves behind copies cached under the first route's year-long `immutable` policy, which
 * would otherwise show an emoji after it's hidden or deleted.
 */
const EMOJI_FILE_VERSION = 2;

/** Where an emoji's file is served: `/api/emoji/<file>?v=<version>`. */
export function emojiFileUrl(file: string): string {
  return `/api/emoji/${file}?v=${EMOJI_FILE_VERSION}`;
}

/** Whether `url` is one `emojiFileUrl` makes, so Markdown can't point an emoji at another file. */
export function isEmojiFileUrl(url: string): boolean {
  return /^\/api\/emoji\/[0-9a-f]{20}(?:\.png|\.gif|\.still\.png)\?v=\d+$/.test(url);
}
