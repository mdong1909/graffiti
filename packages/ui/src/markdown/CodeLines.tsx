import { linkAttributes } from "@graffiti/shared/links.ts";
import {
  MAX_LINE_LENGTH,
  glimpse,
  lineSegments,
  sliceSegments,
} from "@graffiti/shared/markdown/codeLines.ts";
import type { CodeLine, CodeSegment } from "@graffiti/shared/markdown/codeLines.ts";
import { Fragment, useLayoutEffect, useMemo, useRef } from "react";
import type { CSSProperties } from "react";

import { useCodeTokens } from "./useCodeTokens.ts";

import classes from "./codeLines.module.css";

export type { CodeLine } from "@graffiti/shared/markdown/codeLines.ts";

/** The custom properties these lines set inline. */
type LinesVars = CSSProperties & { "--graffiti-code-lines-gutter"?: string };
type TokenVars = CSSProperties & {
  "--code-light"?: string | undefined;
  "--code-dark"?: string | undefined;
};

export interface CodeLinesProps {
  /** Lines in order, numbered as in the file; a jump in numbers draws a gap. */
  lines: ReadonlyArray<CodeLine>;
  /** The file's path, which picks the language they're highlighted as. */
  path?: string | undefined;
  /** The language, when there's no path or it says nothing. */
  lang?: string | undefined;
  /** Makes each line's number a link, to the line in the file. */
  lineHref?: ((line: number) => string) | undefined;
  /**
   * One short row per line, for a search result: smaller, no gutter, and each line starting near
   * its first match, so the match shows however narrow the row.
   */
  glimpse?: boolean | undefined;
  /**
   * Inside a `CodeFrame`: the code views' gutter and padding, with the lines scrolling sideways
   * together, starting where the first match shows.
   */
  framed?: boolean | undefined;
}

/** Characters a glimpse keeps of a line. */
const GLIMPSE_WIDTH = 160;

/**
 * Lines of a file shown out of the file, as search results show them: numbered as in the file,
 * highlighted like `CodeBlock`, with each match marked and lines that matched tinted.
 */
export function CodeLines({ lines, path, lang, lineHref, glimpse: short, framed }: CodeLinesProps) {
  const texts = useMemo(() => lines.map((line) => line.text.slice(0, MAX_LINE_LENGTH)), [lines]);
  const tokens = useCodeTokens(texts.join("\n"), path, lang);
  const digits = String(lines.at(-1)?.number ?? 1).length;
  // The gutter's width: its padding (12px + 8px) and the widest number, in whole pixels so the line
  // beside the numbers meets the one the frame draws above and below them.
  const vars: LinesVars = { "--graffiti-code-lines-gutter": `round(up, 20px + ${digits}ch, 1px)` };
  const scroller = useRef<HTMLDivElement>(null);
  const matched = lines.find((line) => line.marks?.length);
  const firstMatch = matched && `${matched.number}:${matched.marks?.[0]?.start}`;
  useLayoutEffect(() => {
    const view = scroller.current;
    const mark = view?.querySelector("mark");
    if (!view || !mark) {
      return;
    }
    view.scrollLeft = 0;
    const { left, right } = view.getBoundingClientRect();
    const match = mark.getBoundingClientRect();
    if (match.right > right) {
      // To the middle, so the code around the match shows too.
      view.scrollLeft = match.left - (left + right) / 2;
    }
  }, [firstMatch]);
  const rows = (
    <div className={short ? `${classes.lines} ${classes.glimpse}` : classes.lines}>
      {lines.map((line, index) => {
        const text = texts[index] ?? "";
        const marks = line.marks ?? [];
        let segments = lineSegments(text, tokens?.[index] ?? null, marks);
        let cutStart = false;
        let cutEnd = text.length < line.text.length;
        if (short) {
          const view = glimpse({ ...line, text }, GLIMPSE_WIDTH);
          segments = sliceSegments(segments, view.from, view.to);
          cutStart = view.cutStart;
          cutEnd = view.cutEnd;
        }
        const previous = lines[index - 1];
        const hit = !short && marks.length > 0;
        const href = lineHref?.(line.number);
        return (
          <Fragment key={line.number}>
            {!short && previous && line.number > previous.number + 1 && (
              <div className={classes.gap} />
            )}
            {href ? (
              <a
                href={href}
                className={`${classes.number} ${hit ? classes.hit : ""}`}
                {...linkAttributes(href)}
              >
                {line.number}
              </a>
            ) : (
              <span className={`${classes.number} ${hit ? classes.hit : ""}`}>{line.number}</span>
            )}
            <code className={`${classes.text} ${hit ? classes.hit : ""}`}>
              {cutStart && <span className={classes.cut}>…</span>}
              {segments.map((segment, at) => (
                <Segment key={at} segment={segment} />
              ))}
              {cutEnd && <span className={classes.cut}>…</span>}
            </code>
          </Fragment>
        );
      })}
    </div>
  );
  return framed ? (
    <div ref={scroller} className={classes.framed} style={vars}>
      {rows}
    </div>
  ) : (
    rows
  );
}

function Segment({ segment }: { segment: CodeSegment }) {
  const style: TokenVars | undefined =
    segment.light || segment.dark
      ? { "--code-light": segment.light, "--code-dark": segment.dark }
      : undefined;
  const text = (
    <span className={classes.token} style={style}>
      {segment.text}
    </span>
  );
  return segment.mark ? <mark className={classes.mark}>{text}</mark> : text;
}
