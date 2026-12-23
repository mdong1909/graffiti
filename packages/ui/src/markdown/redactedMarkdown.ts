import {
  REDACTED_SECRET,
  mayHoldRedactedSecret,
  redactedSecretText,
} from "@graffiti/shared/redaction.ts";
import type { Components } from "@pierre/words/html";

import { redactedSecretHtml } from "../redactedSecret.ts";

/**
 * Removed secrets in Markdown (`<Markdown redacted>`).
 *
 * A mark, `[redacted: API token]`, is also how Markdown writes a link to a reference, so text that
 * defines `[redacted: API token]: https://…` would turn it into one. So marks are taken out before
 * the parser reads the text: each becomes its kind between two characters Unicode keeps for a
 * program's own use, which mean nothing to Markdown. Its spaces are a third, so a URL with a mark
 * in it stays whole. The element hooks then draw the bar in text, and put the words back in
 * attributes. Fences, URLs and labels, which leave the HTML, put them back with `restoreRedacted`.
 */
const OPEN = "\u{FDD0}";
const CLOSE = "\u{FDD1}";
const SPACE = "\u{FDD2}";

const HIDDEN = new RegExp(`${OPEN}([^${OPEN}${CLOSE}]*)${CLOSE}`, "g");
const TAG_OR_HIDDEN = new RegExp(`<[^>]*>|${HIDDEN.source}`, "g");

const kindOf = (hidden: string) => hidden.replaceAll(SPACE, " ");

/** Markdown with each mark out of the parser's reach, or the same text when it has none. */
export function hideRedacted(markdown: string): string {
  return mayHoldRedactedSecret(markdown)
    ? markdown.replace(
        REDACTED_SECRET,
        (_mark, kind: string) => `${OPEN}${kind.replaceAll(" ", SPACE)}${CLOSE}`,
      )
    : markdown;
}

/** Text the parser gave back, with each mark's words again. */
export function restoreRedacted(text: string): string {
  return text.includes(OPEN)
    ? text.replaceAll(HIDDEN, (_hidden, kind: string) => redactedSecretText(kindOf(kind)))
    : text;
}

const ENCODED = new RegExp([OPEN, CLOSE, SPACE].map(encodeURIComponent).join("|"), "g");

/** `restoreRedacted` for a URL, where the parser percent-encodes what stands for a mark. */
export function restoreRedactedUrl(url: string): string {
  const decoded = url.replaceAll(ENCODED, decodeURIComponent);
  return decoded.replaceAll(HIDDEN, (hidden) => encodeURI(restoreRedacted(hidden)));
}

/** An element's HTML with a bar for each mark in its text, and the words in its attributes. */
function drawRedacted(html: string): string {
  return html.includes(OPEN)
    ? html.replaceAll(TAG_OR_HIDDEN, (part, kind: string | undefined) =>
        kind === undefined ? restoreRedacted(part) : redactedSecretHtml(kindOf(kind)),
      )
    : html;
}

/** The elements that hold a Markdown document's text, directly or in elements of their own. */
const TEXT_ELEMENTS = [
  "p",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "th",
  "td",
  "summary",
  "details",
  "inlineCode",
];

/** `components` with each mark drawn first, so the app's own hooks read its words. */
export function redactedComponents(components: Components): Components {
  const hooks = new Map(Object.entries(components));
  return {
    ...components,
    ...Object.fromEntries(
      TEXT_ELEMENTS.map((element) => {
        const own = hooks.get(element);
        return [element, (html: string) => (own ? own(drawRedacted(html)) : drawRedacted(html))];
      }),
    ),
  };
}
