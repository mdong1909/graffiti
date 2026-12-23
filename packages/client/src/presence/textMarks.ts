import { useLayoutEffect, useState } from "react";
import type { RefObject } from "react";

/**
 * Someone's selection and caret in a block of text, as character offsets into its text content
 * (what `textContent` reads, across every text node inside it). `from` equal to `to` is no
 * selection, only a caret.
 */
export interface TextMark {
  /** Whose mark it is, to match the measured place back to them. */
  id: string;
  from: number;
  to: number;
  caret: number;
}

/** A box in pixels from the top left of the measured element. */
export interface TextBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where a `TextMark` falls on screen: one box per line its selection covers, and its caret. */
export interface TextMarkPlace {
  id: string;
  rects: Array<TextBox>;
  caret: TextBox | null;
}

function isText(node: Node): node is Text {
  return node.nodeType === Node.TEXT_NODE;
}

/**
 * The text node and offset within it that a character offset into `root`'s text content falls
 * on, clamped to the text there is. Null when `root` has no text at all.
 */
export function findTextPosition(
  root: Node,
  offset: number,
): { node: Text; offset: number } | null {
  const walker = root.ownerDocument?.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let last: Text | null = null;
  let remaining = Math.max(0, offset);
  for (let node = walker?.nextNode(); node; node = walker?.nextNode()) {
    if (!isText(node)) {
      continue;
    }
    if (remaining <= node.length) {
      return { node, offset: remaining };
    }
    remaining -= node.length;
    last = node;
  }
  return last ? { node: last, offset: last.length } : null;
}

function rangeAt(root: Node, from: number, to: number): Range | null {
  const start = findTextPosition(root, from);
  const end = findTextPosition(root, to);
  if (!start || !end) {
    return null;
  }
  const range = root.ownerDocument?.createRange();
  range?.setStart(start.node, start.offset);
  range?.setEnd(end.node, end.offset);
  return range ?? null;
}

/** Each mark's boxes measured from the real text inside `root`, relative to `root`'s own box. */
export function measureTextMarks(
  root: HTMLElement,
  marks: ReadonlyArray<TextMark>,
): Array<TextMarkPlace> {
  const base = root.getBoundingClientRect();
  const relative = (box: DOMRect): TextBox => ({
    left: box.left - base.left,
    top: box.top - base.top,
    width: box.width,
    height: box.height,
  });
  return marks.map((mark) => {
    const selection = mark.to > mark.from ? rangeAt(root, mark.from, mark.to) : null;
    const caret = rangeAt(root, mark.caret, mark.caret)?.getBoundingClientRect();
    return {
      id: mark.id,
      rects: selection
        ? Array.from(selection.getClientRects(), relative).filter((box) => box.width > 0.5)
        : [],
      caret: caret?.height ? relative(caret) : null,
    };
  });
}

/**
 * Where each mark falls in the text inside `ref`, measured with `Range`s from the real text, so
 * other people's carets and selections line up with whatever font and wrapping it has. Measured
 * again when the marks or the text change and when it resizes. Draw the result with
 * `RemoteSelection` and `RemoteCaret` inside the same element, which must be positioned. In the
 * editor, use TipTap's `coordsAtPos` instead.
 */
export function useTextMarks(
  ref: RefObject<HTMLElement | null>,
  marks: ReadonlyArray<TextMark>,
): Array<TextMarkPlace> {
  const [places, setPlaces] = useState<Array<TextMarkPlace>>([]);
  const key = JSON.stringify(marks.map((mark) => [mark.id, mark.from, mark.to, mark.caret]));
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) {
      return;
    }
    const measure = () => setPlaces(measureTextMarks(root, marks));
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(root);
    const text = new MutationObserver(measure);
    text.observe(root, { characterData: true, childList: true, subtree: true });
    return () => {
      resize.disconnect();
      text.disconnect();
    };
    // `key` stands for `marks`, which callers rebuild every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, key]);
  return places;
}
