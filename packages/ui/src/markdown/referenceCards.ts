/**
 * When references draw as cards: a top-level paragraph that holds nothing but references, each
 * of a kind with a card, draws them as a row of cards instead of a line of text. A bare link
 * pasted on its own line becomes a card with no marking; a reference in a sentence, a heading, a
 * list item, a quote or a table cell stays inline. Writing `view="link"` on a directive keeps it
 * inline wherever it stands, which the editor's Show as link does.
 *
 * `<Markdown>` rewrites its source so each such paragraph is an `island-reference-cards` fence
 * (`markReferenceCards`), since a card is a block and can't sit inside a `<p>`. The editor works
 * the same rule out over its document (`isCardRow`), so both agree.
 */
import {
  directivesIn,
  FENCE,
  HEADING,
  tableLines,
} from "@graffiti/shared/markdown/markdownDirectives.ts";
import type { DirectiveData } from "@graffiti/shared/markdown/markdownDirectives.ts";

import type { IslandAttributes } from "./islands.ts";

/** The block island a row of cards is drawn by: ```` ```island-reference-cards ```` . */
export const CARDS_ISLAND = "reference-cards";

/** The directive attribute that keeps a reference inline: `view="link"`. */
export const VIEW_ATTRIBUTE = "view";

/** A piece of a paragraph, as `isCardRow` weighs it. */
export type CardRowPart =
  | { type: "reference"; card: boolean }
  | { type: "space" }
  | { type: "other" };

/**
 * Whether a top-level paragraph draws as a row of cards: it holds at least one reference, every
 * reference in it can be a card, and nothing else but spaces and line breaks.
 */
export function isCardRow(parts: ReadonlyArray<CardRowPart>): boolean {
  let references = 0;
  for (const part of parts) {
    if (part.type === "space") {
      continue;
    }
    if (part.type === "other" || !part.card) {
      return false;
    }
    references++;
  }
  return references > 0;
}

/** Whether a directive's author asked for it to stay inline. */
export function keptInline(attributes: IslandAttributes): boolean {
  return attributes[VIEW_ATTRIBUTE] === "link";
}

/** Lines that start anything but a plain paragraph: indented, a list, a quote, HTML, a table. */
const NOT_PARAGRAPH = /^(?:[ \t]|[-*+](?:[ \t]|$)|\d{1,9}[.)](?:[ \t]|$)|[>#|<])/;
const TABLE_OPEN = /<table\b/gi;
const TABLE_CLOSE = /<\/table>/gi;

/**
 * `markdown` with each top-level paragraph of references that can all be cards (`canCard`)
 * turned into an `island-reference-cards` fence listing them. Code, headings, lists, quotes,
 * GFM tables and HTML tables (Confluence's layouts) are left alone, as is any paragraph with a
 * word of text in it.
 */
export function markReferenceCards(
  markdown: string,
  canCard: (directive: DirectiveData) => boolean,
): string {
  if (!markdown.includes(":")) {
    return markdown;
  }
  const lines = markdown.split("\n");
  const tables = tableLines(lines);
  const out: Array<string> = [];
  let fence: string | null = null;
  let htmlTables = 0;
  let changed = false;
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    const fenceMatch = FENCE.exec(line)?.[1];
    if (fence !== null) {
      if (fenceMatch && fenceMatch[0] === fence[0] && fenceMatch.length >= fence.length) {
        fence = null;
      }
      out.push(line);
      index++;
      continue;
    }
    if (fenceMatch) {
      fence = fenceMatch;
      out.push(line);
      index++;
      continue;
    }
    if (line.trim() === "") {
      out.push(line);
      index++;
      continue;
    }
    let end = index;
    while (
      end < lines.length &&
      (lines[end] ?? "").trim() !== "" &&
      !FENCE.test(lines[end] ?? "")
    ) {
      end++;
    }
    const block = lines.slice(index, end);
    const cards =
      htmlTables === 0 && block.every((_, offset) => !tables.has(index + offset))
        ? cardsIn(block, canCard)
        : null;
    if (cards) {
      out.push(...cardsFence(cards));
      changed = true;
    } else {
      out.push(...block);
    }
    for (const each of block) {
      htmlTables = Math.max(
        0,
        htmlTables + (each.match(TABLE_OPEN)?.length ?? 0) - (each.match(TABLE_CLOSE)?.length ?? 0),
      );
    }
    index = end;
  }
  return changed ? out.join("\n") : markdown;
}

/** The directives a paragraph's lines hold, when they hold nothing else and all can be cards. */
function cardsIn(
  block: ReadonlyArray<string>,
  canCard: (directive: DirectiveData) => boolean,
): Array<DirectiveData> | null {
  const cards: Array<DirectiveData> = [];
  for (const line of block) {
    if (HEADING.test(line) || NOT_PARAGRAPH.test(line)) {
      return null;
    }
    let rest = "";
    let last = 0;
    for (const directive of directivesIn(line)) {
      if (!canCard(directive.data)) {
        return null;
      }
      rest += line.slice(last, directive.start);
      last = directive.end;
      cards.push(directive.data);
    }
    if ((rest + line.slice(last)).trim() !== "") {
      return null;
    }
  }
  return cards.length > 0 ? cards : null;
}

/** The fence for a row of cards, its JSON safe to sit between backticks. */
function cardsFence(cards: ReadonlyArray<DirectiveData>): Array<string> {
  const data = { id: JSON.stringify(cards), items: cards };
  return [
    `\`\`\`island-${CARDS_ISLAND}`,
    JSON.stringify(data).replaceAll("`", String.raw`\u0060`),
    "```",
  ];
}

/** The references in a row of cards' island data, or null when it isn't one. */
export function cardsInData(data: IslandAttributes): Array<DirectiveData> | null {
  const items = data["items"];
  if (!Array.isArray(items)) {
    return null;
  }
  const cards: Array<DirectiveData> = [];
  for (const item of items) {
    const card = directiveData(item);
    if (!card) {
      return null;
    }
    cards.push(card);
  }
  return cards;
}

function directiveData(value: unknown): DirectiveData | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  if (!("name" in value) || !("label" in value) || !("attributes" in value)) {
    return null;
  }
  const { name, label, attributes } = value;
  if (typeof name !== "string" || typeof label !== "string") {
    return null;
  }
  if (typeof attributes !== "object" || attributes === null || Array.isArray(attributes)) {
    return null;
  }
  const fields: Record<string, string> = {};
  for (const [key, field] of Object.entries(attributes)) {
    if (typeof field !== "string") {
      return null;
    }
    fields[key] = field;
  }
  return { name, label, attributes: fields };
}
