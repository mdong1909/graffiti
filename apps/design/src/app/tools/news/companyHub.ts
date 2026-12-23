// @ts-nocheck -- it reads records, and there is no server to type them yet

import { graphemes } from "@graffiti/shared/format/format.js";
import { unsizedImageUrl } from "@graffiti/shared/markdown/markdownLinks.ts";
import { parseMarkdown, toMarkdownString } from "@graffiti/shared/markdown/markdownTree.ts";
import type { Nodes } from "mdast";

import type { JsonResult } from "../../records.ts";
import { storageToMarkdown } from "../wiki/storage.ts";
import type { HeadingAnchor, StorageContext } from "../wiki/storage.ts";
import { COMPANY_HUB } from "./hub.ts";
import type { CompanyNews, NewsStory } from "./hub.ts";

/*
 * The Company Hub's stories, read from its storage format. Its "What's New?" heading holds the
 * latest stories and "Catch Up: Recent News and Updates" older ones under topic headings, each
 * story a third-level heading followed by a few paragraphs. Stories have no dates; they're kept
 * in the page's order, which Comms keeps newest first under each heading.
 *
 * The page goes through the wiki's own converter, which says the id the page gives each heading
 * (`anchors`), so a story links to the same id as the page's outline would. A story whose
 * heading holds a Jira macro has none (the page names it from the issue's summary) and links to
 * the Hub itself.
 */

/** Top-level headings whose stories are news; anything else ends them. */
const NEWS_SECTION = /^(what.?s new|catch up)\b|\bnews (and|&) updates\b/i;

/** Enough of a story's text to fill a line, whatever the width. */
const SUMMARY_LENGTH = 200;

/** Confluence's h1, h2 and h3 in the converter's Markdown, which keeps `#` for the title. */
const SECTION_DEPTH = 2;
const TOPIC_DEPTH = 3;
const STORY_DEPTH = 4;

/** Only heading and paragraph text is read, so links, mentions and files need no lookups. */
const CONTEXT: StorageContext = {
  pageId: "",
  spaceKey: "",
  pageHref: () => null,
  username: () => null,
  rewriteLink: (url) => url,
  attachmentHref: () => "",
};

/**
 * A node's text as the wiki page shows it: what `Markdown` leaves of a heading once its tags
 * are stripped. Raw HTML is dropped by the renderer and images show no text.
 */
function shownText(node: Nodes): string {
  if (node.type === "html" || node.type === "image" || node.type === "imageReference") {
    return "";
  }
  if ("value" in node) {
    return node.value;
  }
  if (node.type === "break") {
    return " ";
  }
  return "children" in node ? node.children.map((child) => shownText(child)).join("") : "";
}

function collapse(text: string): string {
  return text.replaceAll(/\s+/g, " ").trim();
}

type Block =
  | { type: "heading"; depth: number; text: string }
  | { type: "text"; text: string }
  | { type: "image"; url: string };

/** Headings and paragraphs in reading order, wherever lists and callouts put them. */
function blocks(node: Nodes, out: Array<Block> = []): Array<Block> {
  if (node.type === "heading") {
    out.push({ type: "heading", depth: node.depth, text: shownText(node).trim() });
  } else if (node.type === "image") {
    out.push({ type: "image", url: node.url });
  } else if (node.type === "paragraph") {
    out.push({ type: "text", text: collapse(shownText(node)) });
    // A picture inside a paragraph is still the story's picture.
    for (const child of node.children) {
      if (child.type === "image") {
        out.push({ type: "image", url: child.url });
      }
    }
  } else if ("children" in node) {
    for (const child of node.children) {
      blocks(child, out);
    }
  }
  return out;
}

/** At most `SUMMARY_LENGTH` characters, cut at a word where there is one, never mid-emoji. */
export function cutSummary(text: string): string {
  const chars = graphemes(text);
  if (chars.length <= SUMMARY_LENGTH) {
    return text;
  }
  const head = chars.slice(0, SUMMARY_LENGTH).join("");
  const space = head.lastIndexOf(" ");
  return `${space > 0 ? head.slice(0, space) : head}…`;
}

/** A heading as a label: "What's New?" → "What's New". */
function label(text: string): string {
  return collapse(text).replace(/[\s?:!.]+$/, "");
}

/** Where an attachment of the Hub loads from; without one, stories have no picture. */
export type AttachmentHref = (pageId: string, fileName: string) => string;

/**
 * The stories on the Company Hub, from its storage format, in the order the page lists them.
 * Each story's picture is the first one after its heading, which the Hub lays out beside it.
 */
export function parseCompanyNews(
  storage: string,
  pageTitle: string,
  attachmentHref: AttachmentHref = () => "",
): Array<NewsStory> {
  const { markdown, anchors } = storageToMarkdown(storage, {
    ...CONTEXT,
    pageId: COMPANY_HUB.pageId,
    attachmentHref,
    title: pageTitle,
  });
  // The converter's headings, in the order the Markdown has them, each taken by the first
  // heading of the same text.
  let next = 0;
  const anchorFor = (text: string): HeadingAnchor | undefined => {
    const index = anchors.findIndex((anchor, at) => at >= next && anchor.text === text);
    if (index < 0) {
      return undefined;
    }
    next = index + 1;
    return anchors[index];
  };
  const stories: Array<NewsStory> = [];
  let section: string | null = null;
  let story: {
    title: string;
    section: string;
    anchor: string | null;
    image: string | null;
    text: Array<string>;
  } | null = null;
  const finish = () => {
    if (story) {
      const { text, ...rest } = story;
      stories.push({ ...rest, summary: cutSummary(text.join(" ")) });
      story = null;
    }
  };
  for (const block of blocks(parseMarkdown(markdown))) {
    if (block.type === "image") {
      if (story && !story.image && block.url) {
        story.image = unsizedImageUrl(block.url);
      }
      continue;
    }
    if (block.type === "text") {
      if (story && block.text) {
        story.text.push(block.text);
      }
      continue;
    }
    const text = collapse(block.text);
    const anchor = anchorFor(text)?.id ?? null;
    if (block.depth <= SECTION_DEPTH) {
      finish();
      section = NEWS_SECTION.test(text) ? label(text) : null;
    } else if (section !== null && block.depth === TOPIC_DEPTH) {
      finish();
      // Under "Catch Up", topics; the section's own name stays for stories before the first.
      section = label(text);
    } else if (section !== null && block.depth === STORY_DEPTH) {
      finish();
      story = { title: text.replaceAll("\u2063", ""), section, anchor, image: null, text: [] };
    }
  }
  finish();
  return stories;
}

/**
 * One story out of the Hub's Markdown as the wiki page renders it (`getConfluencePage`): its
 * heading's content up to the next heading at the same level or above, without the heading,
 * which the article page shows as its title. `occurrence` picks among stories with the same
 * title, counting from 0 (`findHubStory`). Null when no such heading is there.
 */
export function sliceStory(markdown: string, title: string, occurrence = 0): string | null {
  const children = parseMarkdown(markdown).children;
  const start = children
    .flatMap((node, index) =>
      node.type === "heading" &&
      node.depth === STORY_DEPTH &&
      collapse(shownText(node)).replaceAll("\u2063", "") === title
        ? [index]
        : [],
    )
    .at(occurrence);
  if (start === undefined) {
    return null;
  }
  const rest = children.slice(start + 1);
  const end = rest.findIndex((node) => node.type === "heading" && node.depth <= STORY_DEPTH);
  const body = end < 0 ? rest : rest.slice(0, end);
  // The Hub draws a line between stories; on a story's own page it would end on one.
  while (body.at(-1)?.type === "thematicBreak") {
    body.pop();
  }
  return toMarkdownString({ type: "root", children: body });
}

/** The parts of the Hub's REST answer News reads. */
export interface HubPage {
  title: string;
  version?: { number: number } | undefined;
  body: { storage: { value: string } };
}

/** Logs a problem with one Hub version, once per `key`. */
export type ReportHub = (key: string, message: string, error?: unknown) => void;

/**
 * What one read of the Hub says: its stories, `restricted` when it's a 404 for the reader, and
 * `failed` when the page won't parse. A read that failed some other way (not connected, Access
 * refusing, Confluence down) gives `undefined`, so nothing is kept and the next load asks again.
 */
export function newsFromHub(
  result: JsonResult<HubPage>,
  report: ReportHub,
  attachmentHref?: AttachmentHref,
): CompanyNews | undefined {
  if (result.status === "missing") {
    return { status: "restricted" };
  }
  if (result.status !== "ok") {
    return undefined;
  }
  const page = result.data;
  const version = String(page.version?.number ?? "?");
  let stories: Array<NewsStory>;
  try {
    stories = parseCompanyNews(page.body.storage.value, page.title, attachmentHref);
  } catch (error) {
    report(`throw:${version}`, `Company Hub version ${version} couldn't be read`, error);
    return { status: "failed" };
  }
  if (stories.length === 0) {
    // Most likely Comms renamed or restructured the news headings this looks for.
    report(
      `empty:${version}`,
      `Company Hub (page ${COMPANY_HUB.pageId}, version ${version}) has no stories under the headings News reads`,
    );
  }
  return { status: "ok", stories };
}

const MINUTE_MS = 60 * 1000;

/**
 * How long a reader's copy is kept: stories for five minutes, and a Hub that won't parse for
 * one, so a broken version isn't fetched and parsed again on every homepage load but a fix shows
 * soon. A 404 isn't kept at all, like any Confluence refusal (`dataIfFound`): someone just given access
 * sees the stories on the next load.
 */
export function newsTtlMs(news: CompanyNews): number {
  switch (news.status) {
    case "ok":
      return 5 * MINUTE_MS;
    case "failed":
      return MINUTE_MS;
    case "restricted":
      return 0;
  }
}
