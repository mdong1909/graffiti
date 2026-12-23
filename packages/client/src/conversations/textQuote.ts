import type { TextQuote } from "@graffiti/shared/conversations/conversations.ts";
import { isElement } from "@graffiti/shared/dom.ts";

/** What a text quote finds: a stretch of each text node it covers, in document order. */
export type TextQuoteSpans = ReadonlyArray<{ node: Text; from: number; to: number }>;

/** Elements whose text isn't the passage's: markers, and notes folded into the text. */
export const QUOTE_SKIPPED = "[data-comment-marker], [data-comment-fold]";

/** Each character of `root`'s text, whitespace runs as one space, with where it is in the page. */
interface FlatText {
  text: string;
  at: Array<{ node: Text; offset: number }>;
}

/** Whitespace, which a quote reads as one space, as the page draws it. */
const WHITESPACE = /\s/;

function isText(node: Node): node is Text {
  return node.nodeType === Node.TEXT_NODE;
}

function flatten(root: Node): FlatText {
  const document = root.ownerDocument ?? globalThis.document;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      isElement(node) && node.matches(QUOTE_SKIPPED)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  let text = "";
  const at: FlatText["at"] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (!isText(node)) {
      continue;
    }
    const data = node.data;
    for (let offset = 0; offset < data.length; offset++) {
      const character = data[offset] ?? "";
      if (WHITESPACE.test(character)) {
        if (text === "" || text.endsWith(" ")) {
          continue;
        }
        text += " ";
      } else {
        text += character;
      }
      at.push({ node, offset });
    }
  }
  return { text, at };
}

/** Where in the flattened text a point in the page falls: the first character at or after it. */
function flatIndex(flat: FlatText, node: Node, offset: number): number {
  const document = node.ownerDocument;
  if (document === null) {
    return -1;
  }
  const point = document.createRange();
  point.setStart(node, offset);
  return flat.at.findIndex((each) => point.comparePoint(each.node, each.offset) >= 0);
}

/** Each match of `text` in `within`, overlapping ones included. */
function matches(within: string, text: string): Array<number> {
  const found: Array<number> = [];
  for (let at = within.indexOf(text); at !== -1; at = within.indexOf(text, at + 1)) {
    found.push(at);
  }
  return found;
}

/** The passage `range` covers in `root`'s text, or null when it covers no words of it. */
export function quoteOf(root: Node, range: Range): TextQuote | null {
  if (!root.contains(range.commonAncestorContainer)) {
    return null;
  }
  const flat = flatten(root);
  const start = flatIndex(flat, range.startContainer, range.startOffset);
  const endIndex = flatIndex(flat, range.endContainer, range.endOffset);
  const end = endIndex === -1 ? flat.text.length : endIndex;
  if (start === -1 || end <= start) {
    return null;
  }
  const raw = flat.text.slice(start, end);
  const text = raw.trim();
  if (text === "") {
    return null;
  }
  const from = start + (raw.length - raw.trimStart().length);
  return { text, occurrence: matches(flat.text, text).filter((at) => at < from).length };
}

/** The stretches of text nodes `quote` names in `root`, or null when the text no longer has it. */
export function findQuote(root: Node, quote: TextQuote): TextQuoteSpans | null {
  const flat = flatten(root);
  const from = matches(flat.text, quote.text)[quote.occurrence];
  if (from === undefined || quote.text === "") {
    return null;
  }
  const spans: Array<{ node: Text; from: number; to: number }> = [];
  for (const { node, offset } of flat.at.slice(from, from + quote.text.length)) {
    const last = spans.at(-1);
    if (last?.node === node) {
      last.to = offset + 1;
    } else {
      spans.push({ node, from: offset, to: offset + 1 });
    }
  }
  return spans;
}
