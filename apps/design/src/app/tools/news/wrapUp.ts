import { ORIGINS } from "../../shared/origins.ts";
import { newsItemId, parseNewsItemId } from "./item.ts";
import { htmlText } from "./publicItems.ts";

/*
 * A blog week's wrap-up post ("Everything we launched during Birthday Week 2026"), read for what
 * it lists. The blog writes them two ways: a heading for each day ("Monday, September 28 -
 * Commitment to open source") or for each topic ("Compute"), each over a table, one row per post.
 * The first cell names the post, usually as a link to it; some wrap-ups only give the title.
 */

/** One post a wrap-up lists: its slug when the row links to it, and its title as written there. */
export type WrapUpEntry = { slug: string | null; title: string };

export type WrapUpSection = {
  heading: string;
  /** `YYYY-MM-DD` when the heading names a day. */
  date: string | null;
  /** What the day or topic was about: the heading after its date, or the whole topic heading. */
  theme: string | null;
  entries: Array<WrapUpEntry>;
};

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const DAY_HEADING =
  /^(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\s+([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+\d{4})?\s*(?:[-–—:|]\s*(.+))?$/i;

/**
 * A day heading's date and theme. Headings leave the year out, so it's the wrap-up's, or the year
 * before for a December day in a January wrap-up.
 */
export function parseDayHeading(
  heading: string,
  publishedAt: number,
): { date: string; theme: string | null } | null {
  const match = DAY_HEADING.exec(heading.trim());
  const month = MONTHS.indexOf((match?.[1] ?? "").toLowerCase());
  const day = Number(match?.[2]);
  if (!match || month === -1 || day < 1 || day > 31) {
    return null;
  }
  const published = new Date(publishedAt);
  const year = published.getUTCFullYear() - (month > published.getUTCMonth() + 1 ? 1 : 0);
  const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { date, theme: match[3]?.trim() || null };
}

const BLOG_HOST = new URL(ORIGINS.blog).host;

/**
 * A post's slug from a link to it on the blog: http or https, with or without its last slash, or
 * relative to the blog, as older posts write them.
 */
export function blogSlug(href: string): string | null {
  if (!URL.canParse(href, ORIGINS.blog)) {
    return null;
  }
  const url = new URL(href, ORIGINS.blog);
  const parts = url.pathname.split("/").filter(Boolean);
  if (url.host !== BLOG_HOST || parts.length !== 1) {
    return null;
  }
  const slug = decodeURIComponent(parts[0] ?? "");
  return parseNewsItemId(newsItemId("blog", slug)) ? slug : null;
}

const LINK = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i;

/** The post a table row or list item names, or null for a header row or one with no title. */
function entryFrom(cell: string): WrapUpEntry | null {
  const link = LINK.exec(cell);
  const slug = link ? blogSlug(link[1] ?? "") : null;
  const title = htmlText(slug && link ? (link[2] ?? "") : cell);
  return title ? { slug, title } : null;
}

function sectionEntries(html: string): Array<WrapUpEntry> {
  const entries: Array<WrapUpEntry> = [];
  const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) => match[1] ?? "");
  for (const [index, row] of rows.entries()) {
    const cell = /<td\b[^>]*>([\s\S]*?)<\/td>/i.exec(row)?.[1];
    // Header rows are `th`, or a first row of bold labels ("What", "In a sentence…").
    if (cell === undefined || (index === 0 && !LINK.test(cell) && /<(?:strong|b)\b/i.test(cell))) {
      continue;
    }
    const entry = entryFrom(cell);
    if (entry) {
      entries.push(entry);
    }
  }
  if (rows.length > 0) {
    return entries;
  }
  // No table: a list of links to posts, or else links to posts in its paragraphs.
  for (const match of html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const entry = entryFrom(match[1] ?? "");
    if (entry?.slug) {
      entries.push(entry);
    }
  }
  if (entries.length > 0) {
    return entries;
  }
  const seen = new Set<string>();
  for (const match of html.matchAll(new RegExp(LINK.source, "gi"))) {
    const slug = blogSlug(match[1] ?? "");
    const title = htmlText(match[2] ?? "");
    if (slug && title && !seen.has(slug)) {
      seen.add(slug);
      entries.push({ slug, title });
    }
  }
  return entries;
}

/** The post's own text from a whole blog page: its first `<article>`, which keeps the footer's links out. */
function articleOf(html: string): string {
  const start = html.search(/<article\b/i);
  if (start === -1) {
    return html;
  }
  const end = html.indexOf("</article>", start);
  return end === -1 ? html.slice(start) : html.slice(start, end);
}

/**
 * What a wrap-up lists, section by section in its order, from its feed's HTML or its whole page.
 * Sections that list no posts (an introduction, "That’s a wrap") are left out.
 */
export function parseWrapUp(html: string, publishedAt: number): Array<WrapUpSection> {
  const body = articleOf(html);
  const headings = [...body.matchAll(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi)];
  const sections: Array<WrapUpSection> = [];
  for (const [index, match] of headings.entries()) {
    const start = (match.index ?? 0) + match[0].length;
    const end = headings[index + 1]?.index ?? body.length;
    const entries = sectionEntries(body.slice(start, end));
    const heading = htmlText(match[2] ?? "");
    if (entries.length === 0 || !heading) {
      continue;
    }
    const day = parseDayHeading(heading, publishedAt);
    sections.push({
      heading,
      date: day?.date ?? null,
      theme: day ? day.theme : heading,
      entries,
    });
  }
  return sections;
}
