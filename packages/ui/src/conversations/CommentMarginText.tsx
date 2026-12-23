import {
  ANCHOR_ATTRIBUTE,
  NOTE_ATTRIBUTE,
  useCommentMargin,
} from "@graffiti/client/conversations/margin.ts";
import { QUOTE_SKIPPED, findQuote, quoteOf } from "@graffiti/client/conversations/textQuote.ts";
import type { TextQuote } from "@graffiti/shared/conversations/conversations.ts";
import { isElement } from "@graffiti/shared/dom.ts";
import { Button, Group, Paper } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import type { CommentAnchorState } from "./CommentAnchor.tsx";
import { NoteCard, PlacedNote } from "./CommentMarginBlock.tsx";

import classes from "./CommentMargin.module.css";

/** A note on a passage of rendered text, which the passage is found by its words. */
export interface CommentPassage {
  /** Unique in its margin: the note's id. */
  anchor: string;
  quote: TextQuote;
  /** Its number, shown after the passage and on the note. */
  n?: number | undefined;
  state?: CommentAnchorState | undefined;
  note: ReactNode;
}

/** Something to do with a selected passage, offered in the bar under it. */
export interface CommentSelectionAction {
  label: string;
  icon: Icon;
  onSelect: (quote: TextQuote) => void;
}

/** The blocks a folded note can sit under: the nearest of these around its passage. */
const BLOCKS = "p, li, blockquote, h1, h2, h3, h4, h5, h6, pre, table, figure";

/** Highlights `passage` in `root`'s text, returning the block it ends in, or null if it's gone. */
function markPassage(root: HTMLElement, passage: CommentPassage): Element | null {
  const spans = findQuote(root, passage.quote);
  const last = spans?.at(-1);
  if (spans === null || last === undefined) {
    return null;
  }
  const document = root.ownerDocument;
  let end: Element | null = null;
  // Each span is in its own text node, so wrapping one leaves the others where they were.
  for (const { node, from, to } of spans) {
    const middle = node.splitText(from);
    middle.splitText(to - from);
    const mark = document.createElement("mark");
    mark.className = classes.anchor ?? "";
    mark.dataset["state"] = passage.state ?? "open";
    mark.setAttribute(ANCHOR_ATTRIBUTE, passage.anchor);
    const around = document.createRange();
    around.selectNode(middle);
    around.surroundContents(mark);
    end = mark;
  }
  if (passage.n !== undefined && end !== null) {
    const marker = document.createElement("sup");
    marker.className = classes.marker ?? "";
    marker.dataset["state"] = passage.state ?? "open";
    marker.dataset["commentMarker"] = "";
    marker.setAttribute("aria-label", `Note ${passage.n}`);
    marker.textContent = String(passage.n);
    end.parentNode?.insertBefore(marker, end.nextSibling);
  }
  return end?.closest(BLOCKS) ?? null;
}

/** Takes out every highlight, marker, and folded note `markPassage` and the text put in. */
function unmark(root: HTMLElement) {
  for (const added of root.querySelectorAll(QUOTE_SKIPPED)) {
    added.remove();
  }
  for (const mark of root.querySelectorAll(`mark[${ANCHOR_ATTRIBUTE}]`)) {
    const parent = mark.parentNode;
    if (parent === null) {
      continue;
    }
    for (let child = mark.firstChild; child !== null; child = mark.firstChild) {
      parent.insertBefore(child, mark);
    }
    mark.remove();
    parent.normalize();
  }
}

/** Where each note goes once its passage is marked: under a block, or after the text if it's gone. */
type FoldPlaces = ReadonlyMap<string, HTMLElement | null>;

/**
 * The selection's passage in `root` and where to offer actions on it, from the top left of
 * `frame`, or null without one.
 */
function selectedIn(
  root: HTMLElement,
  frame: HTMLElement,
): { quote: TextQuote; top: number; left: number } | null {
  const selection = root.ownerDocument.getSelection();
  if (selection === null || selection.isCollapsed || selection.rangeCount === 0) {
    return null;
  }
  const range = selection.getRangeAt(0);
  const inside = (node: Node | null) =>
    node !== null &&
    root.contains(node) &&
    !(isElement(node) ? node : node.parentElement)?.closest(
      `${QUOTE_SKIPPED}, [${NOTE_ATTRIBUTE}]`,
    );
  if (!inside(range.startContainer) || !inside(range.endContainer)) {
    return null;
  }
  const quote = quoteOf(root, range);
  const rects = [...range.getClientRects()];
  const last = rects.at(-1);
  if (quote === null || last === undefined) {
    return null;
  }
  const origin = frame.getBoundingClientRect();
  const first = rects[0] ?? last;
  return { quote, top: last.bottom - origin.top + 6, left: Math.max(0, first.left - origin.left) };
}

/**
 * Rendered text, such as a `Markdown`, with notes on its passages: each passage highlighted and
 * numbered where its words are, and its note in the `CommentMargin` level with it or folded under
 * its paragraph. Passages are found by their words (`TextQuote`), so markup the app renders
 * differently later still finds them; a note whose passage is gone goes after the text.
 * Selecting words in the text offers `selectionActions` in a bar under them, with the selection
 * as a `TextQuote` to keep. The text must not change under a note while it shows, as a reply
 * still streaming would.
 */
export function CommentMarginText({
  passages,
  selectionActions = [],
  children,
}: {
  passages: ReadonlyArray<CommentPassage>;
  selectionActions?: ReadonlyArray<CommentSelectionAction> | undefined;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const margin = useCommentMargin();
  const column = margin?.column ?? null;
  const [places, setPlaces] = useState<FoldPlaces>(new Map());
  const [selected, setSelected] = useState<ReturnType<typeof selectedIn>>(null);
  // What the marks depend on, so a new array of the same passages doesn't mark them again.
  const marks = JSON.stringify(
    passages.map(({ anchor, quote, n, state }) => [anchor, quote.text, quote.occurrence, n, state]),
  );
  const folds = column === null;

  useLayoutEffect(() => {
    const element = text.current;
    if (element === null) {
      return;
    }
    const apply = () => {
      unmark(element);
      const placed = new Map<string, HTMLElement | null>();
      const hosts = new Map<Element, HTMLElement>();
      for (const passage of passages) {
        const block = markPassage(element, passage);
        if (block === null || !folds) {
          placed.set(passage.anchor, null);
          continue;
        }
        let host = hosts.get(block);
        if (host === undefined) {
          host = element.ownerDocument.createElement("div");
          host.className = classes.folded ?? "";
          host.dataset["commentFold"] = "";
          block.parentNode?.insertBefore(host, block.nextSibling);
          hosts.set(block, host);
        }
        placed.set(passage.anchor, host);
      }
      setPlaces(placed);
    };
    // The text's renderer may draw it again (a Markdown renderer once its settings load), which
    // takes the marks out with the old text, so they go back in whenever something but the marks
    // themselves changes it.
    const observer = new MutationObserver((records) => {
      // Notes drawn into the folds change nothing the marks depend on, and neither does a node
      // already taken out of the text, like the suggestion an editor in a note removes as a
      // mention is picked.
      const ours = records.every(
        ({ target }) =>
          !element.contains(target) ||
          (isElement(target) ? target : target.parentElement)?.closest("[data-comment-fold]"),
      );
      if (ours) {
        return;
      }
      observer.disconnect();
      apply();
      observer.takeRecords();
      observer.observe(element, { childList: true, subtree: true, characterData: true });
    });
    apply();
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      unmark(element);
    };
    // `marks` stands for the passages' marks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marks, folds]);

  useEffect(() => {
    const element = text.current;
    const frameElement = root.current;
    if (element === null || frameElement === null || selectionActions.length === 0) {
      return;
    }
    const document = element.ownerDocument;
    let frame = 0;
    const changed = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setSelected(selectedIn(element, frameElement)));
    };
    document.addEventListener("selectionchange", changed);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", changed);
    };
  }, [selectionActions.length]);

  const card = (passage: CommentPassage) => (
    <div key={passage.anchor} {...{ [NOTE_ATTRIBUTE]: passage.anchor }}>
      <NoteCard>{passage.note}</NoteCard>
    </div>
  );
  const lost = passages.filter(
    (passage) => places.has(passage.anchor) && places.get(passage.anchor) === null,
  );

  return (
    <div ref={root} className={classes.passages}>
      <div ref={text}>{children}</div>
      {column !== null && margin !== null
        ? passages.map((passage) =>
            createPortal(
              <PlacedNote anchor={passage.anchor} register={margin.register}>
                {passage.note}
              </PlacedNote>,
              column,
              passage.anchor,
            ),
          )
        : [...new Set(places.values())].map((host) =>
            host === null
              ? null
              : createPortal(
                  passages.filter((passage) => places.get(passage.anchor) === host).map(card),
                  host,
                ),
          )}
      {column === null && lost.length > 0 && <div className={classes.folded}>{lost.map(card)}</div>}
      {selected !== null && (
        <Paper
          withBorder
          radius="md"
          shadow="md"
          p={4}
          className={classes.selectionBar}
          style={{ top: selected.top, left: selected.left }}
          // Keeps the selection while a button is pressed.
          onMouseDown={(event) => event.preventDefault()}
        >
          <Group gap={2} wrap="nowrap">
            {selectionActions.map(({ label, icon: ActionIcon, onSelect }) => (
              <Button
                key={label}
                size="compact-sm"
                variant="subtle"
                leftSection={<ActionIcon size={14} />}
                onClick={() => {
                  onSelect(selected.quote);
                  root.current?.ownerDocument.getSelection()?.removeAllRanges();
                  setSelected(null);
                }}
              >
                {label}
              </Button>
            ))}
          </Group>
        </Paper>
      )}
    </div>
  );
}
