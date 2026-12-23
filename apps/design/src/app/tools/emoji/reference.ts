import { normalizeEmojiName } from "../../shared/emoji-name.ts";

/** The emoji catalog's one id, in fate. */
export const EMOJI_CATALOG_ID = "catalog";

/** An emoji's page, by its name. */
export function emojiHref(name: string): `/emoji/${string}` {
  return `/emoji/${encodeURIComponent(name)}`;
}

/**
 * The emoji name in what someone pasted: `party-cloud`, `:party-cloud:`, or an emoji page's
 * address on any origin (`https://graffiti.apps.example.com/emoji/party-cloud`). Returns the
 * name as typed, lowercased; whether it names an emoji is for the lookup to say.
 */
export function emojiReference(input: string): string {
  const value = input.trim();
  const path = /^https?:\/\//i.test(value) ? pathOf(value) : null;
  if (path !== null) {
    const name = /^\/emoji\/([^/]+)\/?$/.exec(path)?.[1];
    return name === undefined ? "" : normalizeEmojiName(name);
  }
  return normalizeEmojiName(value);
}

function pathOf(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return "";
  }
}

/**
 * Whether an emoji read by id is there. fate resolves a root read by id even when the record is
 * missing or hidden from the reader, so this checks its name, which every emoji has.
 */
export function isFoundEmoji<Record extends { [key: string]: unknown }>(
  record: Record | null,
): record is Record & { name: string } {
  return typeof record?.name === "string";
}
