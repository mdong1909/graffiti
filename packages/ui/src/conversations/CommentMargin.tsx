import {
  ANCHOR_ATTRIBUTE,
  CommentMarginProvider,
  NOTE_ATTRIBUTE,
  marginFolds,
  useCommentMarginGroup,
} from "@graffiti/client/conversations/margin.ts";
import type { CommentMarginState, PlacedMargin } from "@graffiti/client/conversations/margin.ts";
import { isElement } from "@graffiti/shared/dom.ts";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode, SyntheticEvent } from "react";

import { placeNotes } from "./placeNotes.ts";

import classes from "./CommentMargin.module.css";

/** The space between the text and its margin. */
const GAP = 28;

/** The anchor a passage or a note under `target` is about, if any. */
function anchorAt(target: EventTarget | null): string | null {
  if (!isElement(target)) {
    return null;
  }
  const found = target.closest(`[${ANCHOR_ATTRIBUTE}], [${NOTE_ATTRIBUTE}]`);
  return found?.getAttribute(ANCHOR_ATTRIBUTE) ?? found?.getAttribute(NOTE_ATTRIBUTE) ?? null;
}

/**
 * Text with notes in a margin beside it, each level with the passage it's about (`CommentAnchor`)
 * and pushed down when the note above runs long. Where the text would get narrower than it reads
 * well, on a phone or in a narrow pane, each note folds under its paragraph instead. The text is
 * `CommentMarginBlock`s, a paragraph or so each, holding their notes. Pointing at or focusing a
 * note marks its passage, and pointing at a passage marks its note. In a `CommentMarginGroup`, a
 * long note may run down past its own text.
 */
export function CommentMargin({
  width = 320,
  fold = false,
  className,
  children,
}: {
  /** The margin's width in pixels. */
  width?: number | undefined;
  /** Folds every note under its paragraph whatever the width, where the app knows there's no room. */
  fold?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  const group = useCommentMarginGroup();
  const root = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement | null>(null);
  const [column, setColumn] = useState<HTMLElement | null>(null);
  const [folded, setFolded] = useState<boolean | null>(null);
  const notes = useRef(new Set<HTMLElement>());
  const observer = useRef<ResizeObserver | null>(null);
  const frame = useRef(0);
  const active = useRef<string | null>(null);

  const parts = useCallback((): PlacedMargin | null => {
    const element = root.current;
    const margin = columnRef.current;
    return element === null || margin === null
      ? null
      : { root: element, column: margin, notes: notes.current };
  }, []);

  const schedule = useCallback(() => {
    if (group !== null) {
      group.schedule();
      return;
    }
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const own = parts();
      if (own !== null) {
        const end = placeNotes([own]);
        own.column.style.minHeight =
          end === null ? "" : `${end - own.column.getBoundingClientRect().top}px`;
      }
    });
  }, [group, parts]);

  useLayoutEffect(() => group?.add(parts), [group, parts]);

  useLayoutEffect(() => {
    const element = root.current;
    if (element === null) {
      return;
    }
    const resized = new ResizeObserver(() => {
      setFolded(marginFolds(element.clientWidth, width, GAP));
      schedule();
    });
    observer.current = resized;
    resized.observe(element);
    for (const note of notes.current) {
      resized.observe(note);
    }
    return () => {
      resized.disconnect();
      observer.current = null;
      cancelAnimationFrame(frame.current);
    };
  }, [width, schedule]);

  const register = useCallback(
    (note: HTMLElement) => {
      notes.current.add(note);
      observer.current?.observe(note);
      schedule();
      return () => {
        notes.current.delete(note);
        observer.current?.unobserve(note);
        schedule();
      };
    },
    [schedule],
  );

  const attachColumn = useCallback((element: HTMLDivElement | null) => {
    columnRef.current = element;
    setColumn(element);
  }, []);

  const state = useMemo((): CommentMarginState => {
    const folds = fold || folded;
    return { column: folds === false ? column : null, folded: folds, register };
  }, [column, fold, folded, register]);

  // Marks the passage and note `anchor` names, and unmarks the last ones.
  const mark = (anchor: string | null) => {
    const element = root.current;
    if (element === null || anchor === active.current) {
      return;
    }
    for (const marked of element.querySelectorAll("[data-active]")) {
      marked.removeAttribute("data-active");
    }
    active.current = anchor;
    if (anchor !== null) {
      const escaped = CSS.escape(anchor);
      for (const found of element.querySelectorAll(
        `[${ANCHOR_ATTRIBUTE}="${escaped}"], [${NOTE_ATTRIBUTE}="${escaped}"]`,
      )) {
        found.setAttribute("data-active", "");
      }
    }
  };
  const follow = (event: SyntheticEvent) => mark(anchorAt(event.target));
  const widthStyle: CSSProperties & Record<"--comment-margin-width", string> = {
    "--comment-margin-width": `${width}px`,
  };

  return (
    <CommentMarginProvider value={state}>
      <div
        ref={root}
        className={[classes.root, className].filter(Boolean).join(" ")}
        style={widthStyle}
        data-measuring={(!fold && folded === null) || undefined}
        data-folded={fold || folded === true || undefined}
        onPointerOver={follow}
        onFocus={follow}
        onPointerLeave={() => mark(null)}
      >
        <div className={classes.text}>{children}</div>
        <div ref={attachColumn} className={classes.column} />
      </div>
    </CommentMarginProvider>
  );
}
