import { REDACTED_SECRET, mayHoldRedactedSecret } from "@graffiti/shared/redaction.ts";
import { fbs } from "fbtee";

import css from "./redactedSecret.css?inline";

/**
 * `<RedactedSecret>`'s markup for text React doesn't draw: Markdown's HTML and Pierre's code. The
 * three make the same elements, which `redactedSecret.css` styles by attribute.
 */

/** The bar's styles, for inside a shadow root. */
export const REDACTED_SECRET_CSS = css;

/** What the bar says before the kind of secret it was. */
export function redactedWord(): string {
  return fbs(
    "Redacted",
    "On the black bar in a thread's text where a secret was taken out, before its kind: Redacted Cloudflare API token",
  );
}

/** Past this, a kind with "Redacted" before it is wider than a phone's line of text. */
const LONG_KIND = 26;

/** The value of a bar's `data-redacted-secret`, which its styles go by. */
export function redactedSecretSize(kind: string): "" | "long" {
  return kind.length > LONG_KIND ? "long" : "";
}

/**
 * A removed secret as HTML. `kind` is from `REDACTED_SECRET`, whose characters need no escaping.
 * It takes focus, for its tip.
 */
export function redactedSecretHtml(kind: string): string {
  return `<span data-redacted-secret="${redactedSecretSize(kind)}" tabindex="0"><span>[redacted: </span><i data-word="${redactedWord()}" aria-hidden="true"></i>${kind}<span>]</span></span>`;
}

/** A removed secret as an element. */
function redactedSecretElement(kind: string): DocumentFragment {
  return document.createRange().createContextualFragment(redactedSecretHtml(kind));
}

/** Where each text node under `line` starts in its text. */
function textNodes(line: Element): Array<{ node: Node; start: number }> {
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  const nodes: Array<{ node: Node; start: number }> = [];
  let start = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    nodes.push({ node, start });
    start += node.textContent?.length ?? 0;
  }
  return nodes;
}

/**
 * Draws the bar over each mark in one drawn line of highlighted code, where a mark's words may be
 * spread over several tokens. Marks already drawn are left alone, so it can run after every draw.
 */
function drawInLine(line: Element): void {
  // From the last mark, so the ones before it keep their places.
  for (const match of [...(line.textContent ?? "").matchAll(REDACTED_SECRET)].reverse()) {
    const end = match.index + match[0].length;
    const nodes = textNodes(line);
    const first = nodes.findLast(({ start }) => start <= match.index);
    const last = nodes.findLast(({ start }) => start < end);
    if (!first || !last || first.node.parentElement?.closest("[data-redacted-secret]")) {
      continue;
    }
    const range = document.createRange();
    range.setStart(first.node, match.index - first.start);
    range.setEnd(last.node, end - last.start);
    range.deleteContents();
    range.insertNode(redactedSecretElement(match[1] ?? ""));
  }
}

/** Draws the bar over every mark in the code Pierre has drawn into `container`. */
export function drawRedactedSecrets(container: HTMLElement): void {
  for (const line of (container.shadowRoot ?? container).querySelectorAll("[data-line]")) {
    if (mayHoldRedactedSecret(line.textContent ?? "")) {
      drawInLine(line);
    }
  }
}
