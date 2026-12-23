import { decodeEntities } from "../wiki/storage.ts";

/*
 * RSS 2.0, read just well enough for the feeds News follows: the Cloudflare blog's and the
 * developer docs' changelog. Both write regular, flat items, so each element is read by name
 * rather than through a full XML parser, and anything missing is left empty.
 */

export type RssItem = {
  title: string;
  link: string;
  guid: string;
  /** Plain text for the blog; HTML (decoded from its entities) for the changelog. */
  description: string;
  /** `content:encoded`: the whole post as HTML, when the feed carries it. */
  content: string;
  /** `dc:creator`, one per author. */
  creators: Array<string>;
  categories: Array<string>;
  /** The changelog's `<product>`. */
  product: string;
  /** ISO time, or null when `pubDate` is missing or unreadable. */
  publishedAt: string | null;
  /** The `<enclosure>` picture's URL. */
  image: string;
};

/** An element's text: CDATA as it is, anything else with its entities decoded. */
function text(raw: string): string {
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(raw);
  return cdata ? (cdata[1] ?? "") : decodeEntities(raw).trim();
}

function escape(name: string): string {
  return name.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

function all(item: string, name: string): Array<string> {
  const pattern = new RegExp(`<${escape(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${escape(name)}>`, "g");
  return [...item.matchAll(pattern)].map((match) => text(match[1] ?? ""));
}

function first(item: string, name: string): string {
  return all(item, name)[0] ?? "";
}

function isoTime(value: string): string | null {
  const at = Date.parse(value);
  return Number.isNaN(at) ? null : new Date(at).toISOString();
}

/** One `<item>…</item>`, read. */
export function parseRssItem(item: string): RssItem {
  const enclosure = /<enclosure\s[^>]*url="([^"]+)"/.exec(item);
  return {
    title: first(item, "title"),
    link: first(item, "link"),
    guid: first(item, "guid"),
    description: first(item, "description"),
    content: first(item, "content:encoded"),
    creators: all(item, "dc:creator"),
    categories: all(item, "category"),
    product: first(item, "product"),
    publishedAt: isoTime(first(item, "pubDate")),
    image: enclosure ? decodeEntities(enclosure[1] ?? "") : "",
  };
}

const ITEM = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g;

/** Up to `limit` items of a whole feed, in the feed's order. */
export function parseRssItems(xml: string, limit = Infinity): Array<RssItem> {
  const items: Array<RssItem> = [];
  for (const match of xml.matchAll(ITEM)) {
    if (items.length >= limit) {
      break;
    }
    items.push(parseRssItem(match[1] ?? ""));
  }
  return items;
}

/** The most of a feed read before giving up on the rest, in characters. */
export const RSS_MAX_CHARS = 4_000_000;

/**
 * The first `limit` items of a feed read as it downloads, which stops the download once it has
 * them: the changelog's feed is every entry since 2024, megabytes of it, newest first. It also
 * stops after `maxChars`, keeping the items read by then, so a feed that grows or never ends
 * can't hold the worker. Takes the body as text
 * (`response.body.pipeThrough(new TextDecoderStream())`); canceling that cancels the download.
 */
export async function readRssItems(
  body: ReadableStream<string>,
  limit: number,
  maxChars = RSS_MAX_CHARS,
): Promise<Array<RssItem>> {
  const reader = body.getReader();
  const items: Array<RssItem> = [];
  let buffer = "";
  let read = 0;
  try {
    while (items.length < limit && read < maxChars) {
      const { done, value } = await reader.read();
      // Only as much of a chunk as the limit still allows, however large the chunk.
      const kept = done ? "" : value.slice(0, maxChars - read);
      read += kept.length;
      buffer += kept;
      let end = buffer.indexOf("</item>");
      while (end !== -1 && items.length < limit) {
        const start = buffer.lastIndexOf("<item", end);
        if (start !== -1) {
          items.push(...parseRssItems(buffer.slice(start, end + "</item>".length)));
        }
        buffer = buffer.slice(end + "</item>".length);
        end = buffer.indexOf("</item>");
      }
      if (done) {
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return items;
}
